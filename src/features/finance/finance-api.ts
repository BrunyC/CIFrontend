import { api } from '@/lib/api'
import type { OrderChannel, OrderStatus } from '@/features/orders/orders-api'
import type { PaymentMethod } from '@/features/orders/payment'
import type { ExpenseCategory } from './expenses-api'

/** Centavos. */
export interface FinanceAmounts {
  /** Pago pelo comprador. */
  gross: number
  /** Tarifa de venda do canal. */
  saleFee: number
  /** Frete do comprador e do vendedor que fica com o canal. */
  shipping: number
  /** Devolvido ao comprador pelo canal (estornos, inclusive parciais). */
  refunded: number
  /** Diferença que o canal não detalha (impostos, ajustes). */
  other: number
  net: number
}

export interface FinanceTotals extends FinanceAmounts {
  orders: number
  /** Pedidos com líquido ainda estimado. */
  estimated: number
  /** Custo dos produtos vendidos (dos itens com custo). Margem = net − cost. */
  cost: number
  /** Vendas com algum produto sem custo (a margem sai maior que a real). */
  costMissing: number
}

export interface FinanceEntry extends FinanceAmounts {
  id: string
  number: number
  channel: OrderChannel
  status: OrderStatus
  customerName: string
  paidAt: string | null
  /** Pedido manual: como o cliente pagou (null: não informado ou canal). */
  paymentMethod: PaymentMethod | null
  /** O canal ainda não informou o líquido: calculado pelas tarifas. */
  estimated: boolean
  releaseDate: string | null
  released: boolean
  /** Custo dos produtos (dos itens com custo). */
  cost: number
  /** Algum produto da venda sem custo. */
  costMissing: boolean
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
  /** Pedidos manuais do período por forma de pagamento (null: não informada). */
  byPaymentMethod: Array<{ method: PaymentMethod | null; orders: number; gross: number }>
  /**
   * Dinheiro devolvido a clientes (pedido manual pago e depois cancelado ou
   * devolvido, que sai das vendas): registrado no período e ainda a devolver.
   */
  refunds: {
    refunded: { amount: number; orders: number }
    pending: { amount: number; orders: number }
  }
  /** null com filtro de canal (conta a pagar não é de canal). */
  expenses: ExpensesPaid | null
  /** Líquido das vendas − contas pagas; null com filtro de canal. */
  result: number | null
  entries: { items: FinanceEntry[]; total: number; page: number; pageSize: number }
}

/** Contas pagas no período (pela data da baixa), por categoria. */
export interface ExpensesPaid {
  amount: number
  count: number
  byCategory: Array<{ category: ExpenseCategory; amount: number; count: number }>
}

export interface CashFlowDay {
  /** AAAA-MM-DD (Brasília). */
  date: string
  in: number
  out: number
  /** Acumulado até o fim do dia. */
  balance: number
}

/** Previsão dos próximos dias: a receber do canal − contas sem baixa. */
export interface CashFlow {
  from: string
  to: string
  days: CashFlowDay[]
  totals: { in: number; out: number; net: number }
  /** Já atrasados, somados em hoje. */
  late: { in: number; out: number }
  lowest: { date: string; balance: number } | null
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
  cashFlow: (days: number) => ['finance', 'cashflow', days] as const,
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
  cashFlow: (days: number, signal?: AbortSignal) =>
    api<CashFlow>(`/orders/finance/cashflow?days=${days}`, { signal }),
  export: (q: Omit<FinanceQuery, 'page' | 'pageSize'>) =>
    api<FinanceExport>(`/orders/finance/export${queryString(q)}`),
}
