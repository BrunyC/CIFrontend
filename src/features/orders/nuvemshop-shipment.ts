import { api } from '@/lib/api'
import { ApiError } from '@/lib/api'
import type { OrderDetail, OrderSummary } from './orders-api'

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

const STEP_ORDER: ShipmentStep[] = ['packed', 'ready_for_pickup', 'dispatched', 'delivered']

/** Etapas que servem para todos os pedidos selecionados (na ordem do envio). */
export function commonShipmentSteps(
  orders: ReadonlyArray<Pick<OrderDetail, 'channel' | 'status' | 'shipment'>>,
): ShipmentStep[] {
  if (orders.length === 0) return []
  const lists = orders.map((o) => nextShipmentSteps(o))
  return STEP_ORDER.filter((step) => lists.every((steps) => steps.includes(step)))
}

export interface ShipmentBatchResult {
  done: number
  failed: Array<{ number: number; message: string }>
}

/**
 * Marca a etapa nos pedidos, um de cada vez (a Nuvemshop aceita 2 chamadas
 * por segundo e cada pedido faz duas). Falha num pedido não para os outros.
 */
export async function runShipmentBatch(
  orders: ReadonlyArray<Pick<OrderSummary, 'number' | 'channelAccountId' | 'channelOrderId'>>,
  input: ShipmentUpdateInput,
  update: typeof nuvemshopShipmentApi.update = nuvemshopShipmentApi.update,
): Promise<ShipmentBatchResult> {
  const result: ShipmentBatchResult = { done: 0, failed: [] }
  for (const order of orders) {
    if (!order.channelAccountId || !order.channelOrderId) {
      result.failed.push({ number: order.number, message: 'Pedido sem número na Nuvemshop' })
      continue
    }
    try {
      await update(order.channelAccountId, order.channelOrderId, input)
      result.done++
    } catch (err) {
      result.failed.push({
        number: order.number,
        message: err instanceof ApiError ? err.message : 'Falha ao falar com a Nuvemshop',
      })
    }
  }
  return result
}
