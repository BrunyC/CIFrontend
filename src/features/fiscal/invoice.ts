import type { OrderStatus } from '@/features/orders/orders-api'
import type { InvoiceStatus, InvoiceView, NfeCancelPendingOrder } from './nfe-api'

/** Intervalo da consulta enquanto a nota está sendo emitida. */
export const INVOICE_POLL_MS = 1500

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  processing: 'Emitindo',
  authorized: 'Autorizada',
  rejected: 'Rejeitada',
  cancelled: 'Cancelada',
  denied: 'Denegada',
}

/** Chave de acesso em grupos de 4 dígitos, como no DANFE. */
export function formatAccessKey(key: string): string {
  return key.replace(/(\d{4})(?=\d)/g, '$1 ')
}

/** "NF-e nº 12, série 1" (sem número enquanto ele é reservado). */
export function invoiceTitle(invoice: Pick<InvoiceView, 'series' | 'number'>): string {
  if (invoice.number === null) return 'NF-e'
  return `NF-e nº ${invoice.number}, série ${invoice.series}`
}

/**
 * Sem nota, rejeitada, cancelada ou denegada: dá para (re)emitir se a prévia
 * não tiver pendências (a denegada sai com outro número, depois de
 * regularizar o cadastro).
 */
export function canRequestIssue(invoice: InvoiceView | null, previewReady: boolean): boolean {
  if (!previewReady) return false
  return (
    invoice === null ||
    invoice.status === 'rejected' ||
    invoice.status === 'cancelled' ||
    invoice.status === 'denied'
  )
}

/** Arquivos da nota para baixar (a denegada só tem o XML). */
export function invoiceFiles(
  invoice: Pick<InvoiceView, 'hasFiles' | 'hasDanfe'>,
): Array<'danfe' | 'xml'> {
  if (!invoice.hasFiles) return []
  return invoice.hasDanfe === false ? ['xml'] : ['danfe', 'xml']
}

/** Motivo do cancelamento como a SEFAZ recebe: sem espaços sobrando. */
export const normalizeReason = (reason: string) => reason.trim().replace(/\s+/g, ' ')

/** Pedidos cancelados cuja nota ainda dá para cancelar (dentro do prazo). */
export function cancellableCount(
  orders: readonly Pick<NfeCancelPendingOrder, 'cancelDeadline'>[] | undefined,
  now: Date = new Date(),
): number | undefined {
  return orders?.filter(
    (o) => o.cancelDeadline !== null && new Date(o.cancelDeadline).getTime() > now.getTime(),
  ).length
}

/** Pedido que já saiu: a nota não pode mais ser cancelada (só devolução). */
const SHIPPED = new Set<OrderStatus>(['shipped', 'delivered', 'returned'])

export type CancelState =
  /** Nada a mostrar (sem nota autorizada). */
  | { kind: 'none' }
  /** Pode pedir o cancelamento até `deadline`. */
  | { kind: 'available'; deadline: Date }
  | { kind: 'processing' }
  /** Prazo terminou ou mercadoria já saiu: só nota de devolução. */
  | { kind: 'expired'; reason: 'deadline' | 'shipped'; deadline: Date | null }

/** O que a nota permite quanto ao cancelamento (o backend confere de novo). */
export function cancelState(
  invoice: InvoiceView | null | undefined,
  orderStatus: OrderStatus,
  now: Date = new Date(),
): CancelState {
  if (!invoice || invoice.status !== 'authorized') return { kind: 'none' }
  if (invoice.cancellation?.status === 'processing') return { kind: 'processing' }
  const deadline = invoice.cancelDeadline ? new Date(invoice.cancelDeadline) : null
  if (SHIPPED.has(orderStatus)) return { kind: 'expired', reason: 'shipped', deadline }
  if (!deadline || now.getTime() > deadline.getTime()) {
    return { kind: 'expired', reason: 'deadline', deadline }
  }
  return { kind: 'available', deadline }
}

/** O cancelamento terminou agora (estava cancelando): hora de avisar. */
export function cancelFinishedNow(
  before: InvoiceView | null | undefined,
  now: InvoiceView | null | undefined,
): InvoiceView | null {
  if (before?.cancellation?.status !== 'processing' || !now) return null
  if (now.cancellation?.status === 'processing') return null
  return now
}

/** A nota terminou agora (estava emitindo): hora de avisar o resultado. */
export function finishedNow(
  before: InvoiceStatus | undefined,
  now: InvoiceView | null | undefined,
): InvoiceView | null {
  if (before !== 'processing' || !now || now.status === 'processing') return null
  return now
}
