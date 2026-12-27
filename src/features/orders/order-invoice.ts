import type { OrderInvoiceFilter, OrderInvoiceSummary, OrderSummary } from './orders-api'

/** Filtro da coluna Nota (na URL: ?nota=...). */
export const INVOICE_FILTER_LABELS: Record<OrderInvoiceFilter, string> = {
  authorized: 'Autorizada',
  rejected: 'Rejeitada',
  processing: 'Emitindo',
  cancelled: 'Cancelada',
  denied: 'Denegada',
  none: 'Sem nota',
}
export const INVOICE_FILTERS = Object.keys(INVOICE_FILTER_LABELS) as OrderInvoiceFilter[]

/** Até quantas notas a emissão em lote aceita por vez (igual ao backend). */
export const MAX_BATCH_ISSUE = 50

/** Mesmos status do backend em que o pedido pode receber a nota. */
const INVOICEABLE = new Set<OrderSummary['status']>([
  'paid',
  'ready_to_ship',
  'shipped',
  'delivered',
])

/**
 * Pode entrar na emissão em lote: pago (ou depois) e sem nota, com a nota
 * rejeitada (emite de novo) ou cancelada (sai uma nova). Denegada fica de
 * fora: emitir de novo sem regularizar o cadastro gasta outro número.
 * Pendências do pedido só o backend sabe: voltam no resultado.
 */
export function canBatchIssue(order: Pick<OrderSummary, 'status' | 'invoice'>): boolean {
  if (!INVOICEABLE.has(order.status)) return false
  return (
    order.invoice === null ||
    order.invoice.status === 'rejected' ||
    order.invoice.status === 'cancelled'
  )
}

export type InvoiceTone = 'success' | 'warning' | 'destructive' | 'muted'

/** O que a coluna Nota mostra. */
export function invoiceCell(invoice: OrderInvoiceSummary | null): {
  label: string
  tone: InvoiceTone
} {
  if (!invoice) return { label: '—', tone: 'muted' }
  switch (invoice.status) {
    case 'authorized':
      return {
        label: invoice.number ? `NF-e nº ${invoice.number}` : 'Autorizada',
        tone: 'success',
      }
    case 'processing':
      return { label: 'Emitindo', tone: 'warning' }
    case 'rejected':
      return { label: 'Rejeitada', tone: 'destructive' }
    case 'cancelled':
      return {
        label: invoice.number ? `Cancelada nº ${invoice.number}` : 'Cancelada',
        tone: 'muted',
      }
    case 'denied':
      return {
        label: invoice.number ? `Denegada nº ${invoice.number}` : 'Denegada',
        tone: 'destructive',
      }
  }
}

/** Há nota emitindo na página: a lista se atualiza sozinha até terminar. */
export function hasProcessing(
  orders: readonly Pick<OrderSummary, 'invoice'>[] | undefined,
): boolean {
  return !!orders?.some((o) => o.invoice?.status === 'processing')
}
