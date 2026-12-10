import { api } from '@/lib/api'
import type { OrderChannel, OrderStatus } from '@/features/orders/orders-api'

/** Centavos. */
export interface FinanceAmounts {
  /** Pago pelo comprador. */
  gross: number
  /** Tarifa de venda do canal. */
  saleFee: number
  /** Frete do comprador e do vendedor que fica com o canal. */
  shipping: number
  /** Diferença que o canal não detalha (impostos, ajustes). */
  other: number
  net: number
}

export interface FinanceTotals extends FinanceAmounts {
  orders: number
  /** Pedidos com líquido ainda estimado. */
  estimated: number
}

export interface FinanceEntry extends FinanceAmounts {
  id: string
  number: number
  channel: OrderChannel
  status: OrderStatus
  customerName: string
  paidAt: string | null
  /** O canal ainda não informou o líquido: calculado pelas tarifas. */
  estimated: boolean
  releaseDate: string | null
  released: boolean
}

export interface ReceivableDay {
  /** AAAA-MM-DD (Brasília). */
  date: string
  amount: number
  orders: number
  /** A data passou e o dinheiro ainda não liberou. */
  late: boolean
}

export interface FinanceReport {
  from: string
  to: string
  totals: FinanceTotals
  byChannel: Array<FinanceTotals & { channel: OrderChannel }>
  receivables: { total: number; orders: number; days: ReceivableDay[] }
  entries: { items: FinanceEntry[]; total: number; page: number; pageSize: number }
}

export interface FinanceQuery {
  from?: string
  to?: string
  channel?: OrderChannel
  page?: number
  pageSize?: number
}

export const financeKeys = {
  all: ['finance'] as const,
  report: (q: FinanceQuery) => ['finance', q] as const,
}

/** Extrato em CSV, como o servidor gera. */
export interface FinanceExport {
  filename: string
  contentType: string
  content: string
}

function queryString(q: object): string {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') params.set(k, String(v))
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export const financeApi = {
  report: (q: FinanceQuery, signal?: AbortSignal) =>
    api<FinanceReport>(`/orders/finance${queryString(q)}`, { signal }),
  export: (q: Omit<FinanceQuery, 'page' | 'pageSize'>) =>
    api<FinanceExport>(`/orders/finance/export${queryString(q)}`),
}
