import type { OrderDetail, OrderItem } from './orders-api'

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

/** Itens ligados ao catálogo depois do pagamento: não saíram do estoque. */
export function lateLinkedItems(order: Pick<OrderDetail, 'items'>) {
  return order.items.filter((i) => i.linked && i.lateLink)
}

/** Mensagem depois de ligar um item ao catálogo. */
export function linkResultText(item: Pick<OrderItem, 'productName' | 'lateLink'>, others: number) {
  const parts = [`Item ligado a ${item.productName}`]
  if (others > 0) {
    parts[0] += ` e a mais ${others} ${others === 1 ? 'item' : 'itens'} do mesmo anúncio em outros pedidos`
  }
  if (item.lateLink) {
    parts.push('O pedido já tinha sido pago: o estoque deste item não foi baixado.')
  }
  return parts.join('. ')
}

/** Itens sem SKU no catálogo: aparecem no pedido, mas não saem do estoque. */
export function unlinkedItems(order: Pick<OrderDetail, 'items'>) {
  return order.items.filter((i) => !i.linked)
}
