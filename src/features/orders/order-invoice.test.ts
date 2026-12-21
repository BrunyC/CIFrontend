import { describe, expect, it } from 'vitest'
import { canBatchIssue, hasProcessing, invoiceCell } from './order-invoice'

const inv = (
  status: 'processing' | 'authorized' | 'rejected' | 'cancelled' | 'denied',
  number: number | null = 12,
) => ({
  status,
  number,
  series: 1,
})

describe('canBatchIssue', () => {
  it('pedido pago (ou depois) sem nota ou com nota rejeitada', () => {
    expect(canBatchIssue({ status: 'paid', invoice: null })).toBe(true)
    expect(canBatchIssue({ status: 'delivered', invoice: inv('rejected') })).toBe(true)
    // Nota cancelada: sai uma nova.
    expect(canBatchIssue({ status: 'paid', invoice: inv('cancelled') })).toBe(true)
  })

  it('não entra: sem pagamento, cancelado, nota autorizada ou emitindo', () => {
    expect(canBatchIssue({ status: 'pending_payment', invoice: null })).toBe(false)
    expect(canBatchIssue({ status: 'cancelled', invoice: null })).toBe(false)
    expect(canBatchIssue({ status: 'paid', invoice: inv('authorized') })).toBe(false)
    expect(canBatchIssue({ status: 'paid', invoice: inv('processing') })).toBe(false)
    // Denegada: emitir sem regularizar o cadastro gasta outro número.
    expect(canBatchIssue({ status: 'paid', invoice: inv('denied') })).toBe(false)
  })
})

describe('invoiceCell', () => {
  it('mostra o número da autorizada e a situação das outras', () => {
    expect(invoiceCell(inv('authorized'))).toEqual({ label: 'NF-e nº 12', tone: 'success' })
    expect(invoiceCell(inv('authorized', null)).label).toBe('Autorizada')
    expect(invoiceCell(inv('processing')).label).toBe('Emitindo')
    expect(invoiceCell(inv('rejected')).tone).toBe('destructive')
    expect(invoiceCell(inv('cancelled'))).toEqual({ label: 'Cancelada nº 12', tone: 'muted' })
    expect(invoiceCell(inv('denied'))).toEqual({ label: 'Denegada nº 12', tone: 'destructive' })
    expect(invoiceCell(null)).toEqual({ label: '—', tone: 'muted' })
  })
})

describe('hasProcessing', () => {
  it('só com alguma nota emitindo', () => {
    expect(hasProcessing([{ invoice: null }, { invoice: inv('processing') }])).toBe(true)
    expect(hasProcessing([{ invoice: inv('authorized') }])).toBe(false)
    expect(hasProcessing(undefined)).toBe(false)
  })
})
