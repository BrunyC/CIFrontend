import { describe, expect, it } from 'vitest'
import { splitAttributes, splitNumberUnit, toDraftState, toUpdateInput } from './listing-draft'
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
  version: 3,
  category: null,
  readiness: { ready: false, blockers: [], warnings: [] },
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
})
