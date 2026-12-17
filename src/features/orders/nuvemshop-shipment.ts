import { api } from '@/lib/api'
import type { OrderDetail } from './orders-api'

/** Etapas do envio da Nuvemshop que o vendedor marca pela plataforma. */
export type ShipmentStep = 'packed' | 'ready_for_pickup' | 'dispatched' | 'delivered'

export interface ShipmentUpdateInput {
  step: ShipmentStep
  trackingCode?: string
  trackingUrl?: string
  /** A Nuvemshop manda ao comprador o e-mail com o rastreio. */
  notifyCustomer?: boolean
}

export const nuvemshopShipmentApi = {
  update: (storeId: string, orderId: string, input: ShipmentUpdateInput) =>
    api<{ updated: number }>(
      `/nuvemshop/orders/${encodeURIComponent(storeId)}/${encodeURIComponent(orderId)}/shipment`,
      { method: 'POST', body: input },
    ),
}

export const SHIPMENT_STEP_LABELS: Record<ShipmentStep, string> = {
  packed: 'Marcar como embalado',
  ready_for_pickup: 'Pronto para retirada',
  dispatched: 'Despachar',
  delivered: 'Marcar como entregue',
}

/** Etapa atual do envio, como a tela mostra. */
export const SHIPMENT_STATUS_LABELS: Record<string, string> = {
  unpacked: 'A embalar',
  in_preparation: 'Em preparação',
  packed: 'Embalado',
  ready_for_pickup: 'Pronto para retirada',
  dispatched: 'Despachado',
  delivered: 'Entregue',
}

const NEXT_BY_TYPE: Record<string, Record<string, ShipmentStep[]>> = {
  ship: {
    unpacked: ['packed', 'dispatched'],
    in_preparation: ['packed', 'dispatched'],
    packed: ['dispatched'],
    dispatched: ['delivered'],
  },
  pickup: {
    unpacked: ['packed', 'ready_for_pickup'],
    in_preparation: ['packed', 'ready_for_pickup'],
    packed: ['ready_for_pickup'],
    ready_for_pickup: ['delivered'],
  },
  'non-shippable': {
    unpacked: ['delivered'],
    in_preparation: ['delivered'],
  },
}

/**
 * Próximas etapas do envio de um pedido da Nuvemshop (vazio: nada a fazer
 * pela plataforma). Só depois de pago e antes de cancelado.
 */
export function nextShipmentSteps(
  order: Pick<OrderDetail, 'channel' | 'status' | 'shipment'>,
): ShipmentStep[] {
  if (order.channel !== 'nuvemshop' || !order.shipment) return []
  if (!['paid', 'ready_to_ship', 'shipped'].includes(order.status)) return []
  const type = order.shipment.logisticType ?? 'ship'
  const byStatus = NEXT_BY_TYPE[type] ?? NEXT_BY_TYPE.ship
  return byStatus[order.shipment.status ?? 'unpacked'] ?? []
}
