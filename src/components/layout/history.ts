import { useNavigate } from 'react-router'

/**
 * Há tela anterior dentro do app? O React Router guarda a posição no
 * histórico em `history.state.idx` (0 = primeira tela aberta nesta aba).
 */
export function canGoBack(state: unknown): boolean {
  const idx = (state as { idx?: unknown } | null)?.idx
  return typeof idx === 'number' && idx > 0
}

/**
 * Função de "voltar" para botões: a tela anterior do app ou, se a tela foi
 * aberta direto, o caminho de `fallback`.
 */
export function useGoBack(fallback: string): () => void {
  const navigate = useNavigate()
  return () => {
    if (canGoBack(window.history.state)) void navigate(-1)
    else void navigate(fallback)
  }
}
