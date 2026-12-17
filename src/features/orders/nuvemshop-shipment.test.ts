import { describe, expect, it } from 'vitest'
import type { OrderDetail, OrderShipment } from './orders-api'
import { nextShipmentSteps } from './nuvemshop-shipment'

const shipment = (extra: Partial<OrderShipment> = {}): OrderShipment => ({
  externalId: '01MA2CX6JV40Y9KHY8NZXPRXEC',
  accountId: '8640050',
  logisticType: 'ship',
  status: 'unpacked',
  substatus: null,
  handlingDeadline: null,
  trackingNumber: null,
  ...extra,
})

const order = (
  extra: Partial<Pick<OrderDetail, 'channel' | 'status' | 'shipment'>> = {},
): Pick<OrderDetail, 'channel' | 'status' | 'shipment'> => ({
  channel: 'nuvemshop',
  status: 'paid',
  shipment: shipment(),
  ...extra,
})

describe('nextShipmentSteps', () => {
  it('entrega: embalar, despachar, entregar', () => {
    expect(nextShipmentSteps(order())).toEqual(['packed', 'dispatched'])
    expect(nextShipmentSteps(order({ shipment: shipment({ status: 'packed' }) }))).toEqual([
      'dispatched',
    ])
    expect(
      nextShipmentSteps(order({ status: 'shipped', shipment: shipment({ status: 'dispatched' }) })),
    ).toEqual(['delivered'])
    expect(
      nextShipmentSteps(
        order({ status: 'delivered', shipment: shipment({ status: 'delivered' }) }),
      ),
    ).toEqual([])
  })

  it('retirada: embalar, pronto para retirada, entregar', () => {
    const pickup = (status: string) =>
      order({ shipment: shipment({ logisticType: 'pickup', status }) })
    expect(nextShipmentSteps(pickup('unpacked'))).toEqual(['packed', 'ready_for_pickup'])
    expect(nextShipmentSteps(pickup('ready_for_pickup'))).toEqual(['delivered'])
  })

  it('nada a fazer antes do pagamento, cancelado ou fora da Nuvemshop', () => {
    expect(nextShipmentSteps(order({ status: 'pending_payment' }))).toEqual([])
    expect(nextShipmentSteps(order({ status: 'cancelled' }))).toEqual([])
    expect(nextShipmentSteps(order({ channel: 'mercadolivre' }))).toEqual([])
    expect(nextShipmentSteps(order({ shipment: null }))).toEqual([])
  })
})
