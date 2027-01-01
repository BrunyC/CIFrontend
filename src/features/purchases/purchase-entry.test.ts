import { describe, expect, it } from 'vitest'
import type { PurchaseEntryPreviewItem } from './purchase-entries-api'
import {
  entryChoiceErrors,
  initialEntryChoices,
  newProductLink,
  toEntryInput,
  unitCostPreview,
} from './purchase-entry'

const item = (over: Partial<PurchaseEntryPreviewItem> = {}): PurchaseEntryPreviewItem => ({
  position: 1,
  code: 'FOR-1',
  gtin: '7891234567895',
  description: 'Batom vermelho',
  ncm: '33041000',
  cest: '2003700',
  origin: 0,
  unit: 'UN',
  noteQuantity: 12,
  itemCost: 12_000,
  suggestedQuantity: 12,
  match: {
    variantId: 'v1',
    sku: 'BAT-01',
    productName: 'Batom',
    label: 'Vermelho',
    kind: 'standard',
    active: true,
    costPrice: 900,
    via: 'barcode',
  },
  ...over,
})

describe('entrada de compra', () => {
  it('produto reconhecido entra escolhido, com a quantidade sugerida', () => {
    expect(initialEntryChoices([item()])).toEqual([
      {
        position: 1,
        product: { variantId: 'v1', sku: 'BAT-01', name: 'Batom (Vermelho)' },
        quantity: '12',
      },
    ])
  })

  it('kit, arquivado ou sem reconhecimento ficam sem produto', () => {
    const base = item().match!
    const choices = initialEntryChoices([
      item({ match: { ...base, kind: 'kit' } }),
      item({ position: 2, match: { ...base, active: false } }),
      item({ position: 3, match: null, suggestedQuantity: null }),
    ])
    expect(choices.map((c) => c.product)).toEqual([null, null, null])
    expect(choices[2].quantity).toBe('')
  })

  it('quantidade inteira só para quem tem produto', () => {
    const errors = entryChoiceErrors([
      { position: 1, product: { variantId: 'v1', sku: 'A', name: 'A' }, quantity: '1,5' },
      { position: 2, product: null, quantity: '' },
    ])
    expect([...errors.keys()]).toEqual([1])
  })

  it('monta o pedido: sem produto vai com quantidade 0', () => {
    expect(
      toEntryInput(
        [
          { position: 1, product: { variantId: 'v1', sku: 'A', name: 'A' }, quantity: '24' },
          { position: 2, product: null, quantity: '' },
        ],
        'last',
        false,
      ),
    ).toEqual({
      items: [
        { position: 1, variantId: 'v1', quantity: 24 },
        { position: 2, variantId: null, quantity: 0 },
      ],
      costUpdate: 'last',
      createPayables: false,
    })
  })

  it('custo por unidade pela quantidade digitada', () => {
    expect(unitCostPreview(12_000, '24')).toBe(500)
    expect(unitCostPreview(12_000, '')).toBeNull()
  })

  it('cadastro de produto novo com os dados da nota', () => {
    const url = new URL(newProductLink(item()), 'http://x')
    expect(url.pathname).toBe('/produtos/novo')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      nome: 'Batom vermelho',
      ncm: '33041000',
      origem: '0',
      ean: '7891234567895',
      cest: '2003700',
      sku: 'FOR-1',
      custo: '1000',
    })
  })
})
