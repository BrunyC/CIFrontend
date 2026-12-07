import { describe, expect, it } from 'vitest'
import { channelItemUrl, channelOrderUrl, isChannelOrder, unlinkedItems } from './channel-order'
import type { OrderItem } from './orders-api'

const ref = { channel: 'mercadolivre', accountId: '1', externalId: '2000012345' }

describe('channel-order', () => {
  it('identifica pedido de canal', () => {
    expect(isChannelOrder({ channel: 'manual' })).toBe(false)
    expect(isChannelOrder({ channel: 'mercadolivre' })).toBe(true)
  })

  it('monta o link da venda e do anúncio no ML', () => {
    expect(channelOrderUrl({ channel: 'mercadolivre', ref })).toBe(
      'https://www.mercadolivre.com.br/vendas/2000012345/detalhe',
    )
    expect(channelOrderUrl({ channel: 'manual', ref: null })).toBeNull()
    expect(channelItemUrl({ channel: 'mercadolivre' }, 'MLB123')).toBe(
      'https://produto.mercadolivre.com.br/MLB-123',
    )
    expect(channelItemUrl({ channel: 'mercadolivre' }, null)).toBeNull()
  })

  it('lista os itens sem cadastro', () => {
    const item = (linked: boolean) => ({ linked }) as OrderItem
    expect(unlinkedItems({ items: [item(true), item(false)] })).toHaveLength(1)
  })
})
