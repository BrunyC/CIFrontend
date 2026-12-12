/** Mensagens dos navegadores quando um pedaço do app (tela) não carrega. */
const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i

/**
 * Erro ao baixar uma tela: quase sempre o app foi atualizado no servidor e o
 * navegador ainda tem a versão anterior (os arquivos antigos não existem mais).
 */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return CHUNK_ERROR.test(message)
}

const RELOAD_KEY = 'app:reloaded-for-new-version'
/** Intervalo para não recarregar em ciclo se o erro continuar. */
const RELOAD_WINDOW_MS = 30_000

/**
 * Recarrega a página uma vez para buscar a versão nova. Devolve false se já
 * recarregou há pouco (aí a tela mostra o aviso com o botão).
 */
export function reloadOnceForNewVersion(
  storage: Pick<Storage, 'getItem' | 'setItem'> = sessionStorage,
  reload: () => void = () => window.location.reload(),
  now: number = Date.now(),
): boolean {
  const last = Number(storage.getItem(RELOAD_KEY) ?? 0)
  if (now - last < RELOAD_WINDOW_MS) return false
  storage.setItem(RELOAD_KEY, String(now))
  reload()
  return true
}

/** Texto técnico do erro (só mostrado em desenvolvimento). */
export function errorDetails(error: unknown): string {
  if (error instanceof Error) return error.stack ?? `${error.name}: ${error.message}`
  try {
    return JSON.stringify(error, null, 2)
  } catch {
    return String(error)
  }
}
