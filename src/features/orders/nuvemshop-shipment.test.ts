import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api'
import type { OrderDetail, OrderShipment } from './orders-api'
import { commonShipmentSteps, nextShipmentSteps, runShipmentBatch } from './nuvemshop-shipment'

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

describe('commonShipmentSteps', () => {
  it('só as etapas que servem para todos os selecionados', () => {
    const unpacked = order()
    const packed = order({ shipment: shipment({ status: 'packed' }) })
    expect(commonShipmentSteps([unpacked])).toEqual(['packed', 'dispatched'])
    expect(commonShipmentSteps([unpacked, packed])).toEqual(['dispatched'])
    const pickup = order({ shipment: shipment({ logisticType: 'pickup' }) })
    expect(commonShipmentSteps([unpacked, pickup])).toEqual(['packed'])
    expect(commonShipmentSteps([])).toEqual([])
  })
})

describe('runShipmentBatch', () => {
  const row = (number: number, channelOrderId: string | null = String(number * 10)) => ({
    number,
    channelAccountId: '8640050',
    channelOrderId,
  })

  it('um por vez; falha num pedido não para os outros', async () => {
    const update = vi
      .fn()
      .mockResolvedValueOnce({ updated: 1 })
      .mockRejectedValueOnce(new ApiError(400, 'Etapa inválida', {}))
      .mockResolvedValueOnce({ updated: 1 })
    const result = await runShipmentBatch(
      [row(1), row(2), row(3), row(4, null)],
      { step: 'packed' },
      update,
    )
    expect(update).toHaveBeenCalledTimes(3)
    expect(update).toHaveBeenNthCalledWith(1, '8640050', '10', { step: 'packed' })
    expect(result).toEqual({
      done: 2,
      failed: [
        { number: 2, message: 'Etapa inválida' },
        { number: 4, message: 'Pedido sem número na Nuvemshop' },
      ],
    })
  })
})
