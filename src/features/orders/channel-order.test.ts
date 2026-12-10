import { describe, expect, it } from 'vitest'
import {
  channelItemUrl,
  channelOrderUrl,
  isChannelOrder,
  lateLinkedItems,
  linkResultText,
  unlinkedItems,
} from './channel-order'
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

describe('vínculo de itens depois da venda', () => {
  it('lista os ligados depois do pagamento', () => {
    const item = (linked: boolean, lateLink: boolean) => ({ linked, lateLink }) as OrderItem
    expect(
      lateLinkedItems({ items: [item(true, true), item(true, false), item(false, false)] }),
    ).toHaveLength(1)
  })

  it('mensagem do vínculo', () => {
    expect(linkResultText({ productName: 'Caneca', lateLink: false }, 0)).toBe(
      'Item ligado a Caneca',
    )
    expect(linkResultText({ productName: 'Caneca', lateLink: true }, 2)).toBe(
      'Item ligado a Caneca e a mais 2 itens do mesmo anúncio em outros pedidos. O pedido já tinha sido pago: o estoque deste item não foi baixado.',
    )
  })
})
