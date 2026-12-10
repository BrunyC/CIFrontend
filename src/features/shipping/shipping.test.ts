import { describe, expect, it } from 'vitest'
import type { OrderShipment } from '@/features/orders/orders-api'
import { deadlineState, labelState, logisticLabel } from './shipping'

const shipment = (extra: Partial<OrderShipment> = {}): OrderShipment => ({
  externalId: '48760280704',
  accountId: '3898517434',
  logisticType: 'xd_drop_off',
  status: 'ready_to_ship',
  substatus: 'ready_to_print',
  handlingDeadline: null,
  trackingNumber: null,
  ...extra,
})

describe('logisticLabel', () => {
  it('traduz o tipo logístico', () => {
    expect(logisticLabel(shipment())).toBe('Agência Mercado Livre')
    expect(logisticLabel(shipment({ logisticType: 'self_service' }))).toBe('Flex')
    expect(logisticLabel(shipment({ logisticType: 'novo' }))).toBe('Mercado Envios')
    expect(logisticLabel(null)).toBe('Por conta própria')
  })
})

describe('labelState', () => {
  it('etiqueta pronta ou impressa pode ser baixada', () => {
    expect(labelState(shipment())).toMatchObject({ label: 'Etiqueta pronta', printable: true })
    expect(labelState(shipment({ substatus: 'printed' }))).toMatchObject({
      label: 'Etiqueta impressa',
      printable: true,
    })
  })

  it('nota fiscal pendente bloqueia a etiqueta', () => {
    expect(labelState(shipment({ substatus: 'invoice_pending' }))).toMatchObject({
      label: 'Aguardando nota fiscal',
      tone: 'warning',
      printable: false,
    })
  })

  it('Full e pedido sem envio do canal não têm etiqueta', () => {
    expect(labelState(shipment({ logisticType: 'fulfillment' })).printable).toBe(false)
    expect(labelState(null).printable).toBe(false)
  })

  it('ainda não liberada antes de ficar pronta', () => {
    expect(labelState(shipment({ status: 'handling', substatus: 'buffered' }))).toMatchObject({
      label: 'Etiqueta ainda não liberada',
      printable: false,
    })
  })
})

describe('deadlineState', () => {
  const now = new Date('2026-12-10T15:00:00-03:00')

  it('atrasado, hoje, amanhã e data', () => {
    expect(deadlineState('2026-12-08T12:00:00-03:00', now)).toEqual({
      text: 'Atrasado desde 08/12',
      tone: 'late',
    })
    expect(deadlineState('2026-12-10T23:00:00-03:00', now)).toEqual({ text: 'Hoje', tone: 'today' })
    expect(deadlineState('2026-12-11T00:00:00-03:00', now)).toEqual({
      text: 'Amanhã',
      tone: 'soon',
    })
    expect(deadlineState('2026-12-15T00:00:00-03:00', now)).toEqual({ text: '15/12', tone: 'ok' })
  })

  it('sem prazo', () => {
    expect(deadlineState(null, now)).toBeNull()
  })
})
