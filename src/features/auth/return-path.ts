/**
 * Tela para voltar depois do login, só quando a sessão EXPIROU no meio do uso
 * (sair de propósito não guarda nada). Vale para a mesma pessoa: quem entrar
 * com outra conta começa pela Visão geral. Fica na aba (sessionStorage).
 */
const KEY = 'cardoso.returnAfterLogin'

/** Depois disso, a tela guardada não vale mais. */
export const RETURN_MAX_AGE_MS = 12 * 60 * 60_000

interface SavedReturn {
  userId: string
  path: string
  at: number
}

/** Só caminhos internos do app (nada de outro site nem da própria tela de login). */
function isAppPath(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/login')
}

export function rememberReturn(
  userId: string,
  path: string,
  now = Date.now(),
  storage: Storage = sessionStorage,
): void {
  if (!isAppPath(path) || path === '/') return
  storage.setItem(KEY, JSON.stringify({ userId, path, at: now } satisfies SavedReturn))
}

export function forgetReturn(storage: Storage = sessionStorage): void {
  storage.removeItem(KEY)
}

/** A tela guardada para esta pessoa (sem apagar); null: vai para a Visão geral. */
export function returnPathFor(
  userId: string,
  now = Date.now(),
  storage: Storage = sessionStorage,
): string | null {
  try {
    const saved = JSON.parse(storage.getItem(KEY) ?? 'null') as SavedReturn | null
    if (!saved || saved.userId !== userId || !isAppPath(saved.path)) return null
    return now - saved.at <= RETURN_MAX_AGE_MS ? saved.path : null
  } catch {
    return null
  }
}
