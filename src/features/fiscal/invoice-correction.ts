import { MAX_CORRECTIONS, type InvoiceCorrection, type InvoiceView } from './nfe-api'

export type CorrectionState =
  /** Nota sem carta possível (não autorizada ou cancelando). */
  | { kind: 'none' }
  | { kind: 'available'; sequence: number }
  | { kind: 'processing' }
  /** Já tem as 20 cartas que a SEFAZ aceita. */
  | { kind: 'limit' }

/** O que a nota permite quanto à carta de correção (o backend confere de novo). */
export function correctionState(invoice: InvoiceView | null | undefined): CorrectionState {
  if (!invoice || invoice.status !== 'authorized') return { kind: 'none' }
  if (invoice.cancellation?.status === 'processing') return { kind: 'none' }
  const corrections = invoice.corrections ?? []
  if (corrections.some((c) => c.status === 'processing')) return { kind: 'processing' }
  const registered = corrections.filter((c) => c.status === 'registered').length
  if (registered >= MAX_CORRECTIONS) return { kind: 'limit' }
  return { kind: 'available', sequence: registered + 1 }
}

/** A carta registrada que vale (a mais recente); null sem carta registrada. */
export function currentCorrection(
  invoice: Pick<InvoiceView, 'corrections'> | null | undefined,
): InvoiceCorrection | null {
  return invoice?.corrections?.find((c) => c.status === 'registered') ?? null
}

/** A carta que estava indo para a SEFAZ terminou agora: hora de avisar. */
export function correctionFinishedNow(
  before: InvoiceView | null | undefined,
  now: InvoiceView | null | undefined,
): InvoiceCorrection | null {
  const pending = before?.corrections?.find((c) => c.status === 'processing')
  if (!pending || !now) return null
  if (now.corrections?.some((c) => c.status === 'processing')) return null
  // A mais recente com a mesma sequência (uma recusa antiga pode ter a mesma).
  return now.corrections?.find((c) => c.sequence === pending.sequence) ?? null
}
