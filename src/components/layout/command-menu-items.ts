import type { OperatorPermission } from '@/features/auth/permissions'
import { FileUp, Package2, Plus, Receipt, Tag, TrendingUp, type LucideIcon } from 'lucide-react'
import { ACCOUNT_ITEMS, NAV_ITEMS } from './nav-items'

export interface MenuShortcut {
  kind: 'page' | 'action'
  label: string
  to: string
  icon: LucideIcon
  /** Texto à direita (ex.: seção do menu). */
  hint?: string
  /** Palavras que acham o atalho na busca (já sem acento). */
  keywords: string
}

/** Sem acento e em minúsculas, para "notas" achar "Nota fiscal". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/** Todas as palavras digitadas aparecem nas palavras-chave (vazio: tudo). */
export function matchesQuery(keywords: string, query: string): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  return words.every((w) => keywords.includes(w))
}

const ACTIONS: Array<Omit<MenuShortcut, 'kind' | 'keywords'> & { extra: string }> = [
  { label: 'Novo pedido', to: '/pedidos/novo', icon: Plus, extra: 'criar venda balcao manual' },
  { label: 'Novo produto', to: '/produtos/novo', icon: Tag, extra: 'cadastrar criar' },
  { label: 'Novo kit', to: '/produtos/novo?tipo=kit', icon: Package2, extra: 'cadastrar criar' },
  {
    label: 'Importar produtos por planilha',
    to: '/produtos/importar',
    icon: FileUp,
    extra: 'csv excel importacao',
  },
]

/** Telas internas que valem um atalho próprio. */
const SUBPAGES: Array<{
  label: string
  to: string
  icon: LucideIcon
  permission?: OperatorPermission
  extra: string
}> = [
  {
    label: 'Contas a pagar',
    to: '/financeiro/contas-a-pagar',
    icon: Receipt,
    permission: 'finance.view',
    extra: 'despesas boletos fornecedores gastos financeiro',
  },
  {
    label: 'Fluxo de caixa',
    to: '/financeiro/fluxo-de-caixa',
    icon: TrendingUp,
    permission: 'finance.view',
    extra: 'previsao saldo entradas saidas financeiro',
  },
]

/**
 * Telas do menu (menos as "em breve" e as que o usuário não pode ver), do
 * menu do usuário e atalhos de criação.
 */
export function menuShortcuts(
  allowed: (permission: OperatorPermission) => boolean = () => true,
  /** Recursos personalizados da empresa (itens com `feature`). */
  enabled: (feature: string) => boolean = () => false,
): MenuShortcut[] {
  const pages: MenuShortcut[] = [...NAV_ITEMS, ...ACCOUNT_ITEMS]
    .filter(
      (item) =>
        !item.soon &&
        (!item.permission || allowed(item.permission)) &&
        (!item.feature || enabled(item.feature)),
    )
    .map((item) => ({
      kind: 'page',
      label: item.label,
      to: item.to,
      icon: item.icon,
      keywords: normalize(`${item.label} ${item.to.replace(/[/-]/g, ' ')}`),
    }))
  const subpages: MenuShortcut[] = SUBPAGES.filter(
    (p) => !p.permission || allowed(p.permission),
  ).map((p) => ({
    kind: 'page',
    label: p.label,
    to: p.to,
    icon: p.icon,
    keywords: normalize(`${p.label} ${p.extra}`),
  }))
  const actions: MenuShortcut[] = ACTIONS.map(({ extra, ...a }) => ({
    ...a,
    kind: 'action',
    keywords: normalize(`${a.label} ${extra}`),
  }))
  return [...actions, ...pages, ...subpages]
}
