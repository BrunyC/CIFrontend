import { describe, expect, it } from 'vitest'
import type { NfePreview } from './nfe-api'
import { saleInfo } from './sale-info'

const preview = (patch: Partial<NfePreview> = {}) => ({ ...patch }) as NfePreview

describe('saleInfo', () => {
  it('marketplace: internet, intermediador com CNPJ, pagamento e frete', () => {
    expect(
      saleInfo(
        preview({
          presence: 'internet',
          saleIntermediary: { document: '03007331000141', sellerId: '3925617780' },
          paymentType: '17',
          shippingMode: 0,
        }),
      ),
    ).toEqual([
      { label: 'Presença do comprador', value: 'Pela internet' },
      { label: 'Intermediador', value: 'CNPJ 03.007.331/0001-41, vendedor 3925617780' },
      { label: 'Forma de pagamento', value: 'Pix' },
      {
        label: 'Frete',
        value: 'Por conta do vendedor (frete grátis ou pago pela loja)',
      },
    ])
  })

  it('balcão: presencial, sem intermediador na nota e sem transporte', () => {
    const lines = saleInfo(
      preview({
        presence: 'in_person',
        saleIntermediary: null,
        paymentType: '01',
        shippingMode: 9,
      }),
    )
    expect(lines.map((l) => l.value)).toEqual([
      'Presencial (no balcão)',
      'Dinheiro',
      'Sem transporte (retirada ou entrega em mãos)',
    ])
  })

  it('loja própria diz "sem intermediador"; prévia antiga não mostra nada', () => {
    expect(saleInfo(preview({ saleIntermediary: 'none' }))).toEqual([
      { label: 'Intermediador', value: 'Sem intermediador (venda na loja própria)' },
    ])
    expect(saleInfo(preview())).toEqual([])
  })
})
