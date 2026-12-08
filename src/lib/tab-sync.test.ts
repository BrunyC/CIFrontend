import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTabSync, type TabSyncDeps } from './tab-sync'

/** Cadeado exclusivo em memória (como o Web Locks entre abas). */
function fakeLocks() {
  let tail: Promise<unknown> = Promise.resolve()
  return {
    request<T>(_name: string, callback: () => Promise<T>): Promise<T> {
      const run = tail.then(callback, callback)
      tail = run.catch(() => undefined)
      return run
    },
  }
}

const channels: BroadcastChannel[] = []
afterEach(() => {
  channels.splice(0).forEach((c) => c.close())
})

/** Duas "abas" que compartilham cadeado, localStorage e canal. */
function twoTabs() {
  const locks = fakeLocks()
  const store = new Map<string, string>()
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  }
  const name = `abas-${Math.random()}`
  const a = new BroadcastChannel(name)
  const b = new BroadcastChannel(name)
  channels.push(a, b)
  const deps = (channel: BroadcastChannel): TabSyncDeps => ({
    channel,
    locks,
    storage,
    now: () => Date.now(),
  })
  return { a: createTabSync(deps(a)), b: createTabSync(deps(b)) }
}

describe('sessão entre abas', () => {
  it('duas abas renovando juntas chamam o servidor UMA vez e usam o mesmo token', async () => {
    const { a, b } = twoTabs()
    let release!: () => void
    const renewA = vi.fn(
      () => new Promise<string>((resolve) => (release = () => resolve('token-novo'))),
    )
    const renewB = vi.fn(async () => 'nao-deveria')

    const fromA = a.refresh(renewA)
    const fromB = b.refresh(renewB)
    await Promise.resolve()
    release()

    expect(await fromA).toBe('token-novo')
    expect(await fromB).toBe('token-novo')
    expect(renewA).toHaveBeenCalledTimes(1)
    expect(renewB).not.toHaveBeenCalled()
  })

  it('a outra aba recebe o token novo para adotar', async () => {
    const { a, b } = twoTabs()
    const received = new Promise<string>((resolve) => b.onToken(resolve))

    await a.refresh(async () => 'token-novo')

    expect(await received).toBe('token-novo')
  })

  it('renovação que falhou não é compartilhada: a próxima aba tenta de novo', async () => {
    const { a, b } = twoTabs()
    await a.refresh(async () => null)
    const renewB = vi.fn(async () => 'token-b')

    expect(await b.refresh(renewB)).toBe('token-b')
    expect(renewB).toHaveBeenCalledTimes(1)
  })

  it('sair numa aba avisa as outras', async () => {
    const { a, b } = twoTabs()
    const loggedOut = new Promise<void>((resolve) => b.onLogout(resolve))

    a.announceLogout()

    await expect(loggedOut).resolves.toBeUndefined()
  })

  it('sem Web Locks nem canal (navegador antigo) renova normalmente', async () => {
    const sync = createTabSync({ channel: null, locks: null, storage: null, now: Date.now })
    expect(await sync.refresh(async () => 'tok')).toBe('tok')
  })
})
