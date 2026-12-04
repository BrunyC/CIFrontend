import { api } from '@/lib/api'
import type { VariantAttribute } from '@/features/catalog/catalog-api'

export type OrderStatus =
  'pending_payment' | 'paid' | 'ready_to_ship' | 'shipped' | 'delivered' | 'cancelled' | 'returned'

export type OrderChannel = 'manual' | 'mercadolivre' | 'shopee' | 'erp'

export interface OrderSummary {
  id: string
  number: number
  channel: OrderChannel
  status: OrderStatus
  customerName: string
  /** Soma das quantidades. */
  itemCount: number
  firstItem: { productName: string; label: string; imageUrl: string | null }
  /** Quantos itens diferentes além do primeiro. */
  otherItems: number
  /** Centavos. */
  total: number
  createdAt: string
}

export interface OrderPage {
  items: OrderSummary[]
  total: number
  page: number
  pageSize: number
  /** Pedidos por status com os mesmos filtros (sem o de status). */
  counts: Record<OrderStatus | 'all', number>
}

export interface OrderItem {
  variantId: string
  productId: string
  sku: string
  productName: string
  label: string
  kind: 'standard' | 'kit'
  imageUrl: string | null
  quantity: number
  /** Centavos. */
  unitPrice: number
  total: number
}

export interface OrderCustomer {
  name: string
  phone: string | null
  email: string | null
  document: string | null
}

export type OrderStockStatus = 'pending' | 'deducted' | 'insufficient'

export interface OrderStockShortage {
  variantId: string
  sku: string
  requested: number
  available: number
}

export interface OrderDetail {
  id: string
  number: number
  channel: OrderChannel
  ref: { channel: string; accountId: string; externalId: string } | null
  status: OrderStatus
  /** Para onde o pedido pode ir agora. */
  nextStatuses: OrderStatus[]
  customer: OrderCustomer
  items: OrderItem[]
  itemsTotal: number
  shippingPrice: number
  discount: number
  total: number
  notes: string | null
  statusHistory: Array<{
    status: OrderStatus
    at: string
    userId: string | null
    note: string | null
  }>
  paidAt: string | null
  shippedAt: string | null
  deliveredAt: string | null
  cancelledAt: string | null
  returnedAt: string | null
  /** Baixa no estoque depois do pagamento; null antes de pagar. */
  stockStatus: OrderStockStatus | null
  /** O que faltou quando `stockStatus` é `insufficient`. */
  stockShortages: OrderStockShortage[]
  cancelReason: 'out_of_stock' | null
  /** Devolução do dinheiro (o meio de pagamento ainda não existe). */
  refundStatus: 'pending' | null
  version: number
  createdAt: string
  updatedAt: string
}

export interface ListOrdersParams {
  search?: string
  status?: OrderStatus
  channel?: OrderChannel
  /** AAAA-MM-DD (fuso de Brasília). */
  from?: string
  to?: string
  page?: number
  pageSize?: number
}

export interface CreateOrderInput {
  customer: { name: string; phone?: string; email?: string; document?: string }
  items: Array<{ variantId: string; quantity: number; unitPrice?: number }>
  shippingPrice?: number
  discount?: number
  notes?: string
  /** Pagamento já recebido: nasce pago e baixa o estoque. */
  paid?: boolean
}

/** Produto que pode entrar num pedido (busca do catálogo, com kits). */
export interface SellableVariant {
  variantId: string
  productId: string
  productName: string
  sku: string
  kind: 'standard' | 'kit'
  attributes: VariantAttribute[]
  price: number | null
  imageUrl: string | null
}

function queryString(params: object): string {
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') qs.set(key, String(value))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

export const ordersApi = {
  list: (params: ListOrdersParams, signal?: AbortSignal) =>
    api<OrderPage>(`/orders${queryString(params)}`, { signal }),

  get: (id: string, signal?: AbortSignal) =>
    api<OrderDetail>(`/orders/${encodeURIComponent(id)}`, { signal }),

  create: (input: CreateOrderInput) => api<OrderDetail>('/orders', { method: 'POST', body: input }),

  changeStatus: (id: string, input: { status: OrderStatus; version: number; note?: string }) =>
    api<OrderDetail>(`/orders/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: input,
    }),

  searchProducts: (search: string, signal?: AbortSignal) =>
    api<SellableVariant[]>(`/catalog/variants${queryString({ search, includeKits: true })}`, {
      signal,
    }),
}
