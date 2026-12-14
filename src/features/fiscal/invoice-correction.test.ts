import { describe, expect, it } from 'vitest'
import { correctionFinishedNow, correctionState, currentCorrection } from './invoice-correction'
import type { InvoiceCorrection, InvoiceView } from './nfe-api'

const correction = (
  sequence: number,
  status: InvoiceCorrection['status'],
  text = `Correção ${sequence}`,
): InvoiceCorrection => ({
  sequence,
  text,
  status,
  requestedAt: '2026-12-13T12:00:00Z',
  protocol: status === 'registered' ? '352600000000001' : null,
  registeredAt: status === 'registered' ? '2026-12-13T12:00:01Z' : null,
  refusal: status === 'refused' ? { code: '999', message: 'Recusada' } : null,
  hasXml: status === 'registered',
  stuck: false,
})

/** Cartas na ordem da API: a mais recente primeiro. */
const invoice = (corrections: InvoiceCorrection[], patch: Partial<InvoiceView> = {}) =>
  ({ status: 'authorized', cancellation: null, corrections, ...patch }) as InvoiceView

describe('carta de correção', () => {
  it('próxima sequência conta só as registradas', () => {
    expect(correctionState(invoice([]))).toEqual({ kind: 'available', sequence: 1 })
    expect(
      correctionState(invoice([correction(2, 'refused'), correction(1, 'registered')])),
    ).toEqual({ kind: 'available', sequence: 2 })
  })

  it('enviando, limite, nota não autorizada ou cancelando', () => {
    expect(correctionState(invoice([correction(1, 'processing')]))).toEqual({ kind: 'processing' })
    const twenty = Array.from({ length: 20 }, (_, i) => correction(20 - i, 'registered'))
    expect(correctionState(invoice(twenty))).toEqual({ kind: 'limit' })
    expect(correctionState(invoice([], { status: 'cancelled' }))).toEqual({ kind: 'none' })
    expect(
      correctionState(invoice([], { cancellation: { status: 'processing' } as never })),
    ).toEqual({ kind: 'none' })
    expect(correctionState(null)).toEqual({ kind: 'none' })
  })

  it('a carta que vale é a registrada mais recente', () => {
    expect(
      currentCorrection(
        invoice([
          correction(3, 'refused'),
          correction(2, 'registered', 'vale'),
          correction(1, 'registered'),
        ]),
      )?.text,
    ).toBe('vale')
    expect(currentCorrection(invoice([correction(1, 'refused')]))).toBeNull()
  })

  it('avisa quando a carta enviada termina, mesmo com recusa antiga da mesma sequência', () => {
    const before = invoice([
      correction(2, 'processing'),
      correction(2, 'refused'),
      correction(1, 'registered'),
    ])
    expect(correctionFinishedNow(before, before)).toBeNull()
    const after = invoice([
      correction(2, 'registered'),
      correction(2, 'refused'),
      correction(1, 'registered'),
    ])
    expect(correctionFinishedNow(before, after)?.status).toBe('registered')
    expect(correctionFinishedNow(after, after)).toBeNull()
  })
})
