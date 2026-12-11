/**
 * Há tela anterior dentro do app? O React Router guarda a posição no
 * histórico em `history.state.idx` (0 = primeira tela aberta nesta aba).
 */
export function canGoBack(state: unknown): boolean {
  const idx = (state as { idx?: unknown } | null)?.idx
  return typeof idx === 'number' && idx > 0
}
