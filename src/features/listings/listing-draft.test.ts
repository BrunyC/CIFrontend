import { describe, expect, it } from 'vitest'
import {
  invalidVariantPrices,
  listingPriceLabel,
  splitAttributes,
  splitNumberUnit,
  toDraftState,
  toUpdateInput,
  toVariationPrices,
} from './listing-draft'
import type { CategoryAttribute, ListingView } from './listings-api'

const attr = (id: string, required: boolean, allowVariations = false): CategoryAttribute => ({
  id,
  name: id,
  valueType: 'string',
  required,
  allowVariations,
  values: [],
  allowedUnits: [],
  defaultUnit: null,
  maxLength: null,
  hint: null,
  group: null,
})

const listing: ListingView = {
  id: 'l1',
  productId: 'p1',
  status: 'draft',
  title: 'Ventilador',
  categoryName: 'Ventiladores',
  listingType: 'gold_special',
  listingTypeName: 'Clássico',
  price: 15990,
  updatedAt: '',
  categoryId: 'MLB1645',
  categoryPath: ['Ventiladores'],
  freeShipping: false,
  attributes: [{ id: 'BRAND', valueId: null, valueName: 'Arno' }],
  variationMapping: [{ name: 'Voltagem', attributeId: 'VOLTAGE' }],
  sizeChart: null,
  variants: [],
  productChanges: [],
  mlOutdated: false,
  version: 3,
  category: null,
  readiness: { ready: false, blockers: [], warnings: [] },
  mlUserId: null,
  mlItems: [],
  publishedAt: null,
  mlSyncedAt: null,
  publishError: null,
}

describe('listing-draft', () => {
  it('ida e volta: estado da tela -> corpo da API', () => {
    const draft = toDraftState(listing)
    expect(draft.price).toBe('159,90')
    expect(toUpdateInput(draft, 3)).toEqual({
      version: 3,
      title: 'Ventilador',
      categoryId: 'MLB1645',
      listingType: 'gold_special',
      price: 15990,
      freeShipping: false,
      attributes: [{ id: 'BRAND', valueId: null, valueName: 'Arno' }],
      variationMapping: [{ name: 'Voltagem', attributeId: 'VOLTAGE' }],
    })
  })

  it('não envia atributos vazios nem variações sem atributo escolhido', () => {
    const draft = {
      ...toDraftState(listing),
      price: 'abc',
      attributes: {
        BRAND: { id: 'BRAND', valueId: null, valueName: '  ' },
        MODEL: { id: 'MODEL', valueId: null, valueName: 'VM-30' },
      },
      variationMapping: { Voltagem: '' },
    }
    const input = toUpdateInput(draft, 1)
    expect(input.price).toBeNull()
    expect(input.attributes).toEqual([{ id: 'MODEL', valueId: null, valueName: 'VM-30' }])
    expect(input.variationMapping).toEqual([])
  })

  it('atributos ligados a variações saem do formulário', () => {
    const { required, optional } = splitAttributes(
      [attr('BRAND', true), attr('VOLTAGE', true, true), attr('COLOR', false, true)],
      { Voltagem: 'VOLTAGE' },
    )
    expect(required.map((a) => a.id)).toEqual(['BRAND'])
    expect(optional.map((a) => a.id)).toEqual(['COLOR'])
  })

  it('separa número e unidade', () => {
    expect(splitNumberUnit('30 cm', 'mm')).toEqual({ number: '30', unit: 'cm' })
    expect(splitNumberUnit(null, 'cm')).toEqual({ number: '', unit: 'cm' })
    expect(splitNumberUnit('30', 'cm')).toEqual({ number: '30', unit: 'cm' })
  })

  describe('preço por variação', () => {
    const variants = [
      { id: 'v1', sku: 'V-110', label: '110V', price: 15990 },
      { id: 'v2', sku: 'V-220', label: '220V', price: null },
    ]

    it('estado da tela e corpo da API', () => {
      const draft = toDraftState({ ...listing, variants })
      expect(draft.variantPrices).toEqual({ v1: '159,90', v2: '' })
      const input = toUpdateInput({ ...draft, variantPrices: { v1: '149,9', v2: '169,90' } }, 3)
      expect(input.variationPrices).toEqual([
        { variantId: 'v1', price: 14990 },
        { variantId: 'v2', price: 16990 },
      ])
    })

    it('anúncio sem variações não envia preços de variação', () => {
      expect(toUpdateInput(toDraftState(listing), 3)).not.toHaveProperty('variationPrices')
    })

    it('vazios e inválidos ficam de fora; inválidos são apontados', () => {
      const prices = { v1: '10', v2: '', v3: 'abc' }
      expect(toVariationPrices(prices)).toEqual([{ variantId: 'v1', price: 1000 }])
      expect(invalidVariantPrices(prices)).toEqual(['v3'])
    })

    it('faixa de preços nas listas', () => {
      expect(listingPriceLabel({ price: 4990, variants: [] })).toBe(
        listingPriceLabel({ price: 4990, variants: [{ ...variants[0], price: 4990 }] }),
      )
      expect(
        listingPriceLabel({
          price: 4990,
          variants: [
            { ...variants[0], price: 4990 },
            { ...variants[1], price: 5490 },
          ],
        }),
      ).toMatch(/49,90 – R\$\s54,90/)
    })
  })
})
