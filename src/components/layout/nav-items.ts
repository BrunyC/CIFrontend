import {
  FileText,
  LayoutDashboard,
  Megaphone,
  Package,
  Plug,
  ShoppingCart,
  Tag,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Itens ainda não implementados aparecem desabilitados com "Em breve". */
  soon?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Visão geral', to: '/', icon: LayoutDashboard },
  { label: 'Pedidos', to: '/pedidos', icon: ShoppingCart },
  { label: 'Produtos', to: '/produtos', icon: Tag },
  { label: 'Anúncios', to: '/anuncios', icon: Megaphone },
  { label: 'Estoque', to: '/estoque', icon: Package },
  { label: 'Nota fiscal', to: '/nota-fiscal', icon: FileText },
  { label: 'Financeiro', to: '/financeiro', icon: Wallet, soon: true },
  { label: 'Integrações', to: '/integracoes', icon: Plug },
]
