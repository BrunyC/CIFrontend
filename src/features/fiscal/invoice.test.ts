import { describe, expect, it } from 'vitest'
import {
  cancelFinishedNow,
  cancellableCount,
  cancelState,
  canRequestIssue,
  finishedNow,
  formatAccessKey,
  invoiceFiles,
  invoiceTitle,
  normalizeReason,
} from './invoice'
import type { InvoiceCancellation, InvoiceView } from './nfe-api'

const invoice = (patch: Partial<InvoiceView> = {}): InvoiceView => ({
  id: 'i1',
  orderId: 'o1',
  status: 'authorized',
  attempt: 1,
  series: 1,
  number: 12,
  environment: 'homologation',
  accessKey: '35261211444777000161550010000000121000000123',
  protocol: '135260000000001',
  authorizedAt: '2026-12-11T18:00:00Z',
  rejection: null,
  hasFiles: true,
  stuck: false,
  requestedAt: '2026-12-11T17:59:58Z',
  finishedAt: '2026-12-11T18:00:00Z',
  cancelDeadline: '2026-12-12T18:00:00Z',
  cancellation: null,
  corrections: [],
  ...patch,
})

const cancellation = (patch: Partial<InvoiceCancellation> = {}): InvoiceCancellation => ({
  status: 'processing',
  reason: 'Venda cancelada pelo comprador',
  requestedAt: '2026-12-11T19:00:00Z',
  protocol: null,
  cancelledAt: null,
  refusal: null,
  hasXml: false,
  stuck: false,
  ...patch,
})

describe('formatAccessKey', () => {
  it('agrupa os 44 dígitos de 4 em 4', () => {
    const formatted = formatAccessKey('3526121144477700016155001000000012100000012' + '3')
    expect(formatted.split(' ')).toHaveLength(11)
    expect(formatted.startsWith('3526 1211 4447')).toBe(true)
  })
})

describe('invoiceTitle', () => {
  it('mostra número e série; sem número enquanto reserva', () => {
    expect(invoiceTitle(invoice())).toBe('NF-e nº 12, série 1')
    expect(invoiceTitle(invoice({ number: null, series: null }))).toBe('NF-e')
  })
})

describe('invoiceFiles', () => {
  it('DANFE e XML; denegada só o XML; sem arquivos, nada', () => {
    expect(invoiceFiles(invoice())).toEqual(['danfe', 'xml'])
    expect(invoiceFiles(invoice({ status: 'denied', hasDanfe: false }))).toEqual(['xml'])
    expect(invoiceFiles(invoice({ hasFiles: false }))).toEqual([])
  })
})

describe('canRequestIssue', () => {
  it('sem nota ou rejeitada, só com a prévia pronta', () => {
    expect(canRequestIssue(null, true)).toBe(true)
    expect(canRequestIssue(null, false)).toBe(false)
    expect(canRequestIssue(invoice({ status: 'rejected' }), true)).toBe(true)
    // Cancelada: sai uma nota nova para o pedido.
    expect(canRequestIssue(invoice({ status: 'cancelled' }), true)).toBe(true)
    // Denegada: depois de regularizar, sai outra nota (outro número).
    expect(canRequestIssue(invoice({ status: 'denied' }), true)).toBe(true)
    expect(canRequestIssue(invoice({ status: 'processing' }), true)).toBe(false)
    expect(canRequestIssue(invoice(), true)).toBe(false)
  })
})

describe('finishedNow', () => {
  it('avisa só na passagem de emitindo para o resultado', () => {
    expect(finishedNow('processing', invoice())?.status).toBe('authorized')
    expect(finishedNow('processing', invoice({ status: 'rejected' }))?.status).toBe('rejected')
    expect(finishedNow('processing', invoice({ status: 'processing' }))).toBeNull()
    expect(finishedNow('authorized', invoice())).toBeNull()
    expect(finishedNow(undefined, invoice())).toBeNull()
    expect(finishedNow('processing', null)).toBeNull()
  })
})

describe('cancelState', () => {
  const now = new Date('2026-12-12T10:00:00Z')

  it('autorizada, dentro do prazo e sem envio: pode cancelar', () => {
    expect(cancelState(invoice(), 'paid', now)).toEqual({
      kind: 'available',
      deadline: new Date('2026-12-12T18:00:00Z'),
    })
    expect(cancelState(invoice(), 'cancelled', now).kind).toBe('available')
  })

  it('sem nota autorizada não mostra nada', () => {
    expect(cancelState(null, 'paid', now).kind).toBe('none')
    expect(cancelState(invoice({ status: 'cancelled' }), 'paid', now).kind).toBe('none')
    expect(cancelState(invoice({ status: 'rejected' }), 'paid', now).kind).toBe('none')
  })

  it('cancelando, prazo vencido ou mercadoria enviada', () => {
    expect(cancelState(invoice({ cancellation: cancellation() }), 'paid', now).kind).toBe(
      'processing',
    )
    expect(cancelState(invoice(), 'shipped', now)).toMatchObject({
      kind: 'expired',
      reason: 'shipped',
    })
    expect(cancelState(invoice(), 'paid', new Date('2026-12-12T18:00:01Z'))).toMatchObject({
      kind: 'expired',
      reason: 'deadline',
    })
  })
})

describe('cancelFinishedNow', () => {
  it('avisa só quando o cancelamento em andamento termina', () => {
    const before = invoice({ cancellation: cancellation() })
    const done = invoice({
      status: 'cancelled',
      cancellation: cancellation({ status: 'done' }),
    })
    const refused = invoice({ cancellation: cancellation({ status: 'refused' }) })
    expect(cancelFinishedNow(before, done)?.status).toBe('cancelled')
    expect(cancelFinishedNow(before, refused)?.cancellation?.status).toBe('refused')
    expect(cancelFinishedNow(before, before)).toBeNull()
    expect(cancelFinishedNow(invoice(), done)).toBeNull()
    expect(cancelFinishedNow(null, done)).toBeNull()
  })
})

describe('normalizeReason e cancellableCount', () => {
  it('limpa espaços e conta só os que ainda estão no prazo', () => {
    expect(normalizeReason('  venda   cancelada\n pelo cliente ')).toBe(
      'venda cancelada pelo cliente',
    )
    const now = new Date('2026-12-12T10:00:00Z')
    expect(
      cancellableCount(
        [
          { cancelDeadline: '2026-12-12T18:00:00Z' },
          { cancelDeadline: '2026-12-11T18:00:00Z' },
          { cancelDeadline: null },
        ],
        now,
      ),
    ).toBe(1)
    expect(cancellableCount(undefined)).toBeUndefined()
  })
})
