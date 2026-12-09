import { createContext, useContext, useEffect } from 'react'

export interface BreadcrumbState {
  /** Nome da tela de detalhe atual (ex.: "#37"); null fora delas. */
  detail: string | null
  setDetail: (label: string | null) => void
}

export const BreadcrumbContext = createContext<BreadcrumbState>({
  detail: null,
  setDetail: () => {},
})

export function useBreadcrumbContext(): BreadcrumbState {
  return useContext(BreadcrumbContext)
}

/**
 * A tela de detalhe informa o próprio nome para o caminho no topo
 * (ex.: "Pedidos › #37"). Some ao sair da tela.
 */
export function useBreadcrumb(label: string | null | undefined) {
  const { setDetail } = useBreadcrumbContext()
  useEffect(() => {
    setDetail(label ?? null)
    return () => setDetail(null)
  }, [label, setDetail])
}
