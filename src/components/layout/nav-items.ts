import {
  Building2,
  Bot,
  FileText,
  LayoutDashboard,
  Megaphone,
  MessagesSquare,
  Package,
  Plug,
  ShoppingBasket,
  ShoppingCart,
  Tag,
  Truck,
  UserPen,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { OperatorPermission } from '@/features/auth/permissions'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Itens ainda não implementados aparecem desabilitados com "Em breve". */
  soon?: boolean
  /** Só aparece para quem tem a permissão (dono e administradores sempre). */
  permission?: OperatorPermission
  /**
   * Item personalizado: só aparece para a empresa que tem o recurso ligado
   * (plano Avançado; ver `features/plan/features.ts`).
   */
  feature?: string
}

export interface NavGroup {
  /** Sem título: grupo de abertura (Visão geral). */
  title?: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  { items: [{ label: 'Visão geral', to: '/', icon: LayoutDashboard }] },
  {
    title: 'Vendas',
    items: [
      { label: 'Pedidos', to: '/pedidos', icon: ShoppingCart },
      { label: 'Mensagens', to: '/mensagens', icon: MessagesSquare },
      { label: 'Expedição', to: '/expedicao', icon: Truck },
      { label: 'Anúncios', to: '/anuncios', icon: Megaphone },
    ],
  },
  {
    title: 'Catálogo',
    items: [
      { label: 'Produtos', to: '/produtos', icon: Tag },
      { label: 'Estoque', to: '/estoque', icon: Package },
      { label: 'Compras', to: '/compras', icon: ShoppingBasket },
    ],
  },
  {
    title: 'Fiscal e financeiro',
    items: [
      { label: 'Nota fiscal', to: '/nota-fiscal', icon: FileText },
      { label: 'Financeiro', to: '/financeiro', icon: Wallet, permission: 'finance.view' },
    ],
  },
  {
    title: 'Configurações',
    items: [
      { label: 'Integrações', to: '/integracoes', icon: Plug },
      { label: 'Automações', to: '/automacoes', icon: Bot },
    ],
  },
]

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items)

/** Telas do menu do usuário (fora do menu lateral), para o título da barra superior. */
export const ACCOUNT_ITEMS: NavItem[] = [
  { label: 'Minha conta', to: '/conta', icon: UserPen },
  { label: 'Dados da empresa', to: '/empresa', icon: Building2 },
  { label: 'Usuários', to: '/usuarios', icon: Users },
]

/** Seção da tela atual (ex.: /pedidos/123 → Pedidos). */
export function sectionFor(pathname: string): NavItem | undefined {
  return [...NAV_ITEMS, ...ACCOUNT_ITEMS].find(({ to }) =>
    to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`),
  )
}
