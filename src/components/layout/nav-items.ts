import { LayoutDashboard, Package, Plug, ShoppingCart, Wallet, type LucideIcon } from 'lucide-react'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Itens ainda não implementados aparecem desabilitados com "Em breve". */
  soon?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Visão geral', to: '/', icon: LayoutDashboard },
  { label: 'Pedidos', to: '/pedidos', icon: ShoppingCart, soon: true },
  { label: 'Estoque', to: '/estoque', icon: Package, soon: true },
  { label: 'Financeiro', to: '/financeiro', icon: Wallet, soon: true },
  { label: 'Integrações', to: '/integracoes', icon: Plug, soon: true },
]
