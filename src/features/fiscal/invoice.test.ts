import { describe, expect, it } from 'vitest'
import { canRequestIssue, finishedNow, formatAccessKey, invoiceTitle } from './invoice'
import type { InvoiceView } from './nfe-api'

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
  requestedAt: '2026-12-11T17:59:58Z',
  finishedAt: '2026-12-11T18:00:00Z',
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

describe('canRequestIssue', () => {
  it('sem nota ou rejeitada, só com a prévia pronta', () => {
    expect(canRequestIssue(null, true)).toBe(true)
    expect(canRequestIssue(null, false)).toBe(false)
    expect(canRequestIssue(invoice({ status: 'rejected' }), true)).toBe(true)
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
