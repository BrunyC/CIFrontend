import { api } from '@/lib/api'
import type { OrderStatus, PostalAddress } from '@/features/orders/orders-api'

/** Onde corrigir: dados da empresa, cadastro do produto ou o próprio pedido. */
export type NfeIssueScope = 'company' | 'product' | 'order'

export interface NfeIssue {
  scope: NfeIssueScope
  message: string
  /** Produto a corrigir (scope `product`). */
  productId?: string
}

export interface NfePreviewItem {
  position: number
  productId: string | null
  sku: string
  description: string
  ncm: string | null
  cest: string | null
  origin: number | null
  cfop: string | null
  csosn: string
  unit: string
  quantity: number
  /** Centavos. */
  unitPrice: number
  total: number
}

/** Como ficaria a NF-e do pedido (não emite nada). */
export interface NfePreview {
  /** Sem pendências: dá para emitir quando a emissão for ligada. */
  ready: boolean
  issues: NfeIssue[]
  series: number
  number: number
  operationNature: string
  /** null enquanto falta o estado da empresa ou do cliente. */
  interstate: boolean | null
  cfop: string | null
  issuer: {
    legalName: string | null
    document: string | null
    stateRegistration: string | null
    address: PostalAddress | null
  }
  recipient: {
    name: string
    document: string | null
    email: string | null
    phone: string | null
    address: PostalAddress | null
  }
  items: NfePreviewItem[]
  totals: { products: number; shipping: number; discount: number; total: number }
  additionalInfo: string | null
}

export interface NfePendingOrder {
  id: string
  number: number
  customerName: string
  status: OrderStatus
  issues: NfeIssue[]
}

/** Pendências da empresa e dos pedidos pagos ainda não enviados. */
export interface NfePending {
  company: NfeIssue[]
  orders: NfePendingOrder[]
  /** Pedidos conferidos (os mais recentes, até 200). */
  scanned: number
}

export const nfeApi = {
  preview: (orderId: string, signal?: AbortSignal) =>
    api<NfePreview>(`/orders/${encodeURIComponent(orderId)}/nfe-preview`, { signal }),
  pending: (signal?: AbortSignal) => api<NfePending>('/orders/nfe-pending', { signal }),
}

/** Link para corrigir a pendência (null: corrige no próprio pedido). */
export function issueLink(issue: NfeIssue): string | null {
  if (issue.scope === 'company') return '/empresa'
  if (issue.scope === 'product' && issue.productId) return `/produtos/${issue.productId}`
  return null
}
