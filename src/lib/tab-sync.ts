/**
 * Coordena a sessão entre as abas abertas do sistema.
 *
 * O backend troca o refresh token (cookie) a cada renovação e trata o reuso de
 * um token antigo como roubo, encerrando a sessão. Com várias abas, duas
 * renovações ao mesmo tempo com o mesmo cookie derrubariam a pessoa. Então:
 *
 * - só uma aba renova por vez (Web Locks, exclusivo entre abas da origem);
 * - quem renovou avisa as outras com o access token novo (BroadcastChannel),
 *   que o adotam sem chamar o servidor;
 * - sair numa aba sai em todas.
 *
 * O access token só circula em memória e no canal entre abas; no
 * localStorage fica apenas o horário da última renovação.
 */

const CHANNEL = 'cardoso-auth'
const LOCK = 'cardoso-auth-refresh'
const REFRESHED_AT_KEY = 'cardoso-auth-refreshed-at'
/** Quanto esperar pela mensagem de outra aba que acabou de renovar. */
const WAIT_FOR_SHARED_MS = 2000

type TabMessage = { type: 'token'; token: string } | { type: 'logout' }

interface LockManagerLike {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>
}

export interface TabSyncDeps {
  channel: BroadcastChannel | null
  locks: LockManagerLike | null
  storage: Pick<Storage, 'getItem' | 'setItem'> | null
  now: () => number
}

export interface TabSync {
  /**
   * Renova a sessão sem colidir com as outras abas. Se outra aba renovou
   * enquanto esta esperava, usa o token dela e não chama o servidor.
   */
  refresh(renew: () => Promise<string | null>): Promise<string | null>
  /** Outra aba renovou a sessão (token novo para adotar). */
  onToken(listener: (token: string) => void): () => void
  /** Outra aba saiu do sistema. */
  onLogout(listener: () => void): () => void
  announceLogout(): void
}

export function createTabSync(deps: TabSyncDeps): TabSync {
  const tokenListeners = new Set<(token: string) => void>()
  const logoutListeners = new Set<() => void>()
  let shared: { token: string; at: number } | null = null
  const waiters = new Set<() => void>()

  deps.channel?.addEventListener('message', (event: MessageEvent<TabMessage>) => {
    const msg = event.data
    if (msg?.type === 'token' && typeof msg.token === 'string') {
      shared = { token: msg.token, at: deps.now() }
      waiters.forEach((wake) => wake())
      tokenListeners.forEach((l) => l(msg.token))
    } else if (msg?.type === 'logout') {
      logoutListeners.forEach((l) => l())
    }
  })

  const refreshedAt = () => Number(deps.storage?.getItem(REFRESHED_AT_KEY) ?? 0)

  /** Espera o token que outra aba acabou de anunciar (a mensagem pode chegar depois do lock). */
  function waitForShared(since: number): Promise<string | null> {
    if (shared && shared.at >= since) return Promise.resolve(shared.token)
    return new Promise((resolve) => {
      const wake = () => {
        if (shared && shared.at >= since) finish(shared.token)
      }
      const timer = setTimeout(() => finish(null), WAIT_FOR_SHARED_MS)
      function finish(token: string | null) {
        clearTimeout(timer)
        waiters.delete(wake)
        resolve(token)
      }
      waiters.add(wake)
    })
  }

  async function exclusive(startedAt: number, renew: () => Promise<string | null>) {
    // Outra aba renovou enquanto esperávamos o lock: usa o token dela.
    if (refreshedAt() >= startedAt) {
      const token = await waitForShared(startedAt)
      if (token) return token
    }
    const token = await renew()
    if (token) {
      deps.storage?.setItem(REFRESHED_AT_KEY, String(deps.now()))
      deps.channel?.postMessage({ type: 'token', token } satisfies TabMessage)
    }
    return token
  }

  return {
    refresh(renew) {
      const startedAt = deps.now()
      return deps.locks
        ? deps.locks.request(LOCK, () => exclusive(startedAt, renew))
        : exclusive(startedAt, renew)
    },
    onToken(listener) {
      tokenListeners.add(listener)
      return () => tokenListeners.delete(listener)
    },
    onLogout(listener) {
      logoutListeners.add(listener)
      return () => logoutListeners.delete(listener)
    },
    announceLogout() {
      deps.channel?.postMessage({ type: 'logout' } satisfies TabMessage)
    },
  }
}

/** Instância do navegador (sem os recursos, cai no comportamento de uma aba só). */
export function browserTabSync(): TabSync {
  const g = globalThis as typeof globalThis & {
    navigator?: { locks?: LockManagerLike }
    localStorage?: Storage
  }
  const storage = readStorage(g)
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL)
  // No Node (testes) o canal não deve segurar o processo aberto.
  ;(channel as { unref?: () => void } | null)?.unref?.()
  return createTabSync({
    channel,
    locks: g.navigator?.locks ?? null,
    storage,
    now: () => Date.now(),
  })
}

function readStorage(g: { localStorage?: Storage }): TabSyncDeps['storage'] {
  try {
    return g.localStorage ?? null
  } catch {
    return null // localStorage bloqueado (ex.: modo restrito)
  }
}
