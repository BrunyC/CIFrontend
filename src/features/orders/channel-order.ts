import type { OrderDetail } from './orders-api'

/** Pedido que veio de um canal de venda (status e itens seguem o canal). */
export function isChannelOrder(order: Pick<OrderDetail, 'channel'>): boolean {
  return order.channel !== 'manual'
}

/** Página da venda no painel do vendedor do canal, quando existe. */
export function channelOrderUrl(order: Pick<OrderDetail, 'channel' | 'ref'>): string | null {
  if (order.channel === 'mercadolivre' && order.ref && /^\d+$/.test(order.ref.externalId)) {
    return `https://www.mercadolivre.com.br/vendas/${order.ref.externalId}/detalhe`
  }
  return null
}

/** Anúncio do item no canal. */
export function channelItemUrl(
  order: Pick<OrderDetail, 'channel'>,
  externalItemId: string | null,
): string | null {
  const match = externalItemId && /^MLB(\d+)$/.exec(externalItemId)
  if (order.channel === 'mercadolivre' && match) {
    return `https://produto.mercadolivre.com.br/MLB-${match[1]}`
  }
  return null
}

/** Itens sem SKU no catálogo: aparecem no pedido, mas não saem do estoque. */
export function unlinkedItems(order: Pick<OrderDetail, 'items'>) {
  return order.items.filter((i) => !i.linked)
}
