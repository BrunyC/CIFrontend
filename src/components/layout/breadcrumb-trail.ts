import { sectionFor } from './nav-items'

export interface Crumb {
  label: string
  /** Sem link: é a tela atual. */
  to?: string
}

/** Telas internas com nome fixo (sem precisar da tela informar). */
const FIXED: Array<{ path: RegExp; label: (search: URLSearchParams) => string }> = [
  { path: /^\/pedidos\/novo$/, label: () => 'Novo pedido' },
  {
    path: /^\/produtos\/novo$/,
    label: (s) => (s.get('tipo') === 'kit' ? 'Novo kit' : 'Novo produto'),
  },
  { path: /^\/produtos\/importar$/, label: () => 'Importar planilha' },
  { path: /^\/anuncios\/grade$/, label: () => 'Preencher em grade' },
  { path: /^\/anuncios\/lote\/[^/]+$/, label: () => 'Publicação em lote' },
  { path: /^\/financeiro\/contas-a-pagar$/, label: () => 'Contas a pagar' },
  { path: /^\/financeiro\/fluxo-de-caixa$/, label: () => 'Fluxo de caixa' },
]

/**
 * Caminho da tela atual: a seção do menu e, em telas internas, o nome da
 * tela (fixo ou informado pela própria tela, como "#37"). Lista vazia fora
 * das seções conhecidas.
 */
export function breadcrumbTrail(pathname: string, search: string, detail: string | null): Crumb[] {
  const section = sectionFor(pathname)
  if (!section) return []
  if (pathname === section.to) return [{ label: section.label }]

  const params = new URLSearchParams(search)
  const fixed = FIXED.find((f) => f.path.test(pathname))
  const label = fixed?.label(params) ?? detail
  return label
    ? [{ label: section.label, to: section.to }, { label }]
    : [{ label: section.label, to: section.to }]
}
