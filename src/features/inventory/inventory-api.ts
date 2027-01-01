import { api } from '@/lib/api'

export type StockSituation = 'in_stock' | 'out_of_stock'
export type StockKind = 'standard' | 'kit'
/** Entrada soma, saída subtrai, contagem define o saldo. */
export type MovementType = 'entry' | 'exit' | 'count'
/** No histórico também aparecem as movimentações geradas pelos pedidos. */
export type HistoryMovementType =
  | MovementType
  | 'sale'
  | 'sale_reverted'
  | 'purchase_return'
  | 'purchase_return_reverted'
  | 'purchase_entry'

/** Componente de um kit com o disponível dele (explica o disponível do kit). */
export interface KitComponentStock {
  variantId: string
  sku: string
  productName: string
  label: string
  quantity: number
  available: number
}

/** Uma linha da posição: uma variação (SKU) no depósito principal. */
export interface StockRow {
  variantId: string
  productId: string
  productName: string
  /** "Azul / M"; vazio em produto sem variação. */
  label: string
  sku: string
  kind: StockKind
  imageUrl: string | null
  status: 'active' | 'archived'
  /** Saldo físico; null em kits (não têm estoque próprio). */
  onHand: number | null
  /** Reservado para pedidos; null em kits. */
  reserved: number | null
  /** Disponível para venda. Kits: calculado pelos componentes. */
  available: number
  components: KitComponentStock[]
}

export interface StockPage {
  items: StockRow[]
  total: number
  page: number
  pageSize: number
  /** Totais por situação, já com a busca e o tipo aplicados (para as abas). */
  counts: { all: number; inStock: number; outOfStock: number }
}

/** Ordenação do estoque ("-" = decrescente). */
export type StockSort =
  'name' | '-name' | 'sku' | '-sku' | 'onHand' | '-onHand' | 'available' | '-available'

export interface ListStockParams {
  search?: string
  sort?: StockSort
  situation?: StockSituation
  kind?: StockKind
  /** Só estes SKUs (ids das variações). */
  ids?: string[]
  page?: number
  pageSize?: number
}

export interface MovementInput {
  type: MovementType
  note?: string
  items: Array<{ variantId: string; quantity: number }>
}

export interface MovementResult {
  updated: Array<{ variantId: string; sku: string; onHand: number; available: number }>
}

export interface MovementView {
  id: string
  variantId: string
  sku: string
  productName: string | null
  label: string
  type: HistoryMovementType
  /** Com sinal: + entrou, - saiu (na contagem, a diferença). */
  quantity: number
  onHandAfter: number
  note: string | null
  /** Pedido que gerou a movimentação (venda ou estorno). */
  orderId: string | null
  orderNumber: number | null
  createdAt: string
}

export interface MovementsPage {
  items: MovementView[]
  total: number
  page: number
  pageSize: number
}

export interface ListMovementsParams {
  variantId?: string
  page?: number
  pageSize?: number
}

function queryString(params: object): string {
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') qs.set(key, String(value))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

/** SKU que acaba em poucos dias pelo ritmo de vendas dos últimos 30 dias. */
export interface RunningOutItem {
  variantId: string
  productId: string
  productName: string
  label: string
  sku: string
  imageUrl: string | null
  available: number
  /** Média de unidades vendidas por dia. */
  dailySales: number
  /** Dias até acabar (0 = já acabou). */
  daysLeft: number
  /** Unidades para cobrir 30 dias de vendas. */
  suggestedReorder: number
}

export const inventoryApi = {
  runningOut: (days: number, signal?: AbortSignal) =>
    api<RunningOutItem[]>(`/inventory/stock/running-out?days=${days}`, { signal }),

  stock: (params: ListStockParams, signal?: AbortSignal) =>
    api<StockPage>(`/inventory/stock${queryString(params)}`, { signal }),

  move: (input: MovementInput) =>
    api<MovementResult>('/inventory/movements', { method: 'POST', body: input }),

  movements: (params: ListMovementsParams, signal?: AbortSignal) =>
    api<MovementsPage>(`/inventory/movements${queryString(params)}`, { signal }),
}
