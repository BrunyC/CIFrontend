import type { InvoiceStatus, InvoiceView } from './nfe-api'

/** Intervalo da consulta enquanto a nota está sendo emitida. */
export const INVOICE_POLL_MS = 1500

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  processing: 'Emitindo',
  authorized: 'Autorizada',
  rejected: 'Rejeitada',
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

/** Sem nota ou rejeitada: dá para (re)emitir se a prévia não tiver pendências. */
export function canRequestIssue(invoice: InvoiceView | null, previewReady: boolean): boolean {
  if (!previewReady) return false
  return invoice === null || invoice.status === 'rejected'
}

/** A nota terminou agora (estava emitindo): hora de avisar o resultado. */
export function finishedNow(
  before: InvoiceStatus | undefined,
  now: InvoiceView | null | undefined,
): InvoiceView | null {
  if (before !== 'processing' || !now || now.status === 'processing') return null
  return now
}
