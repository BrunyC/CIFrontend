import { describe, expect, it } from 'vitest'
import {
  cellValue,
  countEdits,
  EMPTY_PACKAGE,
  fieldValue,
  fillColumn,
  fillPackage,
  gridColumns,
  otherBlockers,
  parsePackage,
  pendingColumns,
  setCell,
  setField,
  setVariantPrices,
  toGridItems,
  variantPriceValue,
  type GridEdits,
} from './attribute-grid'
import type { CategoryAttribute, CategoryView, ListingRow } from './listings-api'

const attr = (id: string, required: boolean): CategoryAttribute => ({
  id,
  name: id,
  valueType: 'string',
  required,
  allowVariations: false,
  values: [],
  allowedUnits: [],
  defaultUnit: null,
  maxLength: null,
  hint: null,
  group: null,
})

const row = (id: string, over: Partial<ListingRow> = {}): ListingRow => ({
  id,
  productId: 'p',
  status: 'draft',
  title: `Anúncio ${id}`,
  categoryId: 'MLB1',
  categoryName: 'Fones',
  listingType: 'gold_special',
  listingTypeName: 'Clássico',
  price: 1000,
  freeShipping: false,
  updatedAt: '2026-01-01T00:00:00.000Z',
  mlUserId: null,
  mlItems: [],
  publishedAt: null,
  mlSyncedAt: null,
  publishError: null,
  productName: null,
  imageUrl: null,
  sku: null,
  readiness: null,
  ready: false,
  blockerCount: 1,
  attributes: [],
  variationMapping: [],
  variants: [],
  productChanges: [],
  mlOutdated: false,
  version: 3,
  ...over,
})

const pending = (...codes: string[]): Pick<ListingRow, 'readiness'> => ({
  readiness: {
    ready: false,
    warnings: [],
    blockers: codes.map((code) => ({ code, message: `Falta ${code}` })),
  },
})

const brand = (valueName: string | null) => ({ id: 'BRAND', valueId: null, valueName })

const box = { weightKg: '0,3', lengthCm: '20', widthCm: '15', heightCm: '8' }

describe('gridColumns', () => {
  it('obrigatórios e os opcionais escolhidos, na ordem da categoria', () => {
    const category = {
      attributes: [attr('BRAND', true), attr('COLOR', false), attr('MODEL', true)],
    } as CategoryView
    expect(gridColumns(category, []).map((a) => a.id)).toEqual(['BRAND', 'MODEL'])
    expect(gridColumns(category, ['COLOR']).map((a) => a.id)).toEqual(['BRAND', 'COLOR', 'MODEL'])
  })
})

describe('pendingColumns', () => {
  it('uma coluna por pendência presente na página, na ordem fixa', () => {
    const rows = [
      row('a', pending('photos', 'attribute:BRAND')),
      row('b', pending('package', 'title')),
    ]
    expect(pendingColumns(rows)).toEqual(['title', 'package', 'photos'])
  })

  it('some quando ninguém mais precisa', () => {
    expect(pendingColumns([row('a', pending('category'))])).toEqual([])
  })
})

describe('edição de células', () => {
  it('guarda a versão lida e desfaz quando volta ao valor salvo', () => {
    const r = row('a', { attributes: [brand('Sony')] })
    let edits = setCell({}, r, brand('JBL'))
    expect(edits).toEqual({ a: { version: 3, values: { BRAND: brand('JBL') } } })
    expect(cellValue(r, edits, 'BRAND')?.valueName).toBe('JBL')
    edits = setCell(edits, r, brand('Sony'))
    expect(edits).toEqual({})
  })

  it('apagar um valor salvo conta como alteração', () => {
    const r = row('a', { attributes: [brand('Sony')] })
    expect(countEdits(setCell({}, r, brand('')), {})).toEqual({
      total: 1,
      listings: 1,
      products: 0,
    })
  })
})

describe('setField', () => {
  it('título e preço: mostra o salvo, edita e desfaz ao voltar', () => {
    const r = row('a')
    expect(fieldValue(r, {}, 'price')).toBe('10,00')
    let edits = setField({}, r, 'price', '179,90')
    edits = setField(edits, r, 'title', 'Fone novo')
    expect(fieldValue(r, edits, 'title')).toBe('Fone novo')
    expect(countEdits(edits, {}).total).toBe(2)
    edits = setField(edits, r, 'price', '10,00')
    edits = setField(edits, r, 'title', 'Anúncio a ')
    expect(edits).toEqual({})
  })
})

describe('fillColumn', () => {
  const rows = [
    row('a'),
    row('b', { attributes: [brand('Sony')] }),
    row('c', { variationMapping: [{ name: 'Marca', attributeId: 'BRAND' }] }),
  ]

  it('só nas vazias: não sobrescreve e pula atributo de variação', () => {
    const { edits, changed } = fillColumn({}, rows, 'BRAND', brand('JBL'), 'empty')
    expect(changed).toBe(1)
    expect(Object.keys(edits)).toEqual(['a'])
  })

  it('em todas: sobrescreve as preenchidas', () => {
    const { edits, changed } = fillColumn({}, rows, 'BRAND', brand('JBL'), 'all')
    expect(changed).toBe(2)
    expect(Object.keys(edits).sort()).toEqual(['a', 'b'])
  })
})

describe('fillPackage', () => {
  const rows = [
    row('a', { productId: 'p1', ...pending('package') }),
    row('b', { productId: 'p1', ...pending('package') }),
    row('c', { productId: 'p2' }),
    row('d', { productId: 'p3', ...pending('package') }),
  ]

  it('só nos sem embalagem: um por produto, sem sobrescrever o digitado', () => {
    const typed = { ...box, weightKg: '1' }
    const { packages, changed } = fillPackage({ p3: typed }, rows, box, 'empty')
    expect(changed).toBe(1)
    expect(packages).toEqual({ p1: box, p3: typed })
  })

  it('em todos: inclui os que já têm embalagem', () => {
    const { packages, changed } = fillPackage({}, rows, box, 'all')
    expect(changed).toBe(3)
    expect(Object.keys(packages).sort()).toEqual(['p1', 'p2', 'p3'])
    expect(countEdits({}, packages)).toEqual({ total: 3, listings: 0, products: 3 })
  })
})

describe('parsePackage', () => {
  it('converte kg em gramas e valida as medidas', () => {
    expect(parsePackage(box)).toEqual({ weightGrams: 300, lengthCm: 20, widthCm: 15, heightCm: 8 })
    expect(parsePackage(EMPTY_PACKAGE)).toMatch(/Peso inválido/)
    expect(parsePackage({ ...box, heightCm: '8,5' })).toMatch(/Medidas inválidas/)
    expect(parsePackage({ ...box, lengthCm: '501' })).toMatch(/Medidas inválidas/)
  })
})

describe('toGridItems', () => {
  it('limpa espaços e manda vazio como null', () => {
    let edits: GridEdits = setCell({}, row('a'), brand('  JBL  '))
    edits = setCell(edits, row('b', { attributes: [brand('Sony')] }), brand('  '))
    expect(toGridItems(edits)).toEqual({
      items: [
        { id: 'a', version: 3, attributes: [brand('JBL')] },
        { id: 'b', version: 3, attributes: [brand(null)] },
      ],
      errors: {},
    })
  })

  it('manda título e preço em centavos; inválidos ficam de fora com o motivo', () => {
    let edits = setField({}, row('a'), 'price', '179,90')
    edits = setField(edits, row('a'), 'title', '  Fone JBL  ')
    edits = setField(edits, row('b'), 'title', '  ')
    edits = setField(edits, row('c'), 'price', 'abc')
    const { items, errors } = toGridItems(edits)
    expect(items).toEqual([
      { id: 'a', version: 3, attributes: [], price: 17990, title: 'Fone JBL' },
    ])
    expect(Object.keys(errors).sort()).toEqual(['b', 'c'])
  })
})

describe('otherBlockers', () => {
  it('ignora o que a grade resolve (atributos, título, preço, embalagem, fotos)', () => {
    const r = row(
      'a',
      pending('attribute:BRAND', 'photos', 'package', 'title', 'price', 'category'),
    )
    expect(otherBlockers(r)).toEqual(['Falta category'])
  })
})

describe('preço por variação na grade', () => {
  const r = row('a', {
    variants: [
      { id: 'v1', sku: 'A-P', label: 'P', price: 4990 },
      { id: 'v2', sku: 'A-M', label: 'M', price: null },
    ],
  })

  it('mostra o salvo, edita várias de uma vez e desfaz ao voltar', () => {
    expect(variantPriceValue(r, {}, 'v1')).toBe('49,90')
    let edits = setVariantPrices({}, r, { v1: '54,90', v2: '54,90' })
    expect(variantPriceValue(r, edits, 'v2')).toBe('54,90')
    expect(countEdits(edits, {}).total).toBe(2)
    edits = setVariantPrices(edits, r, { v1: '49,90', v2: '' })
    expect(edits).toEqual({})
  })

  it('envia só as variações alteradas, em centavos; inválido vira erro da linha', () => {
    const ok = toGridItems(setVariantPrices({}, r, { v2: '59,90' }))
    expect(ok.items).toEqual([
      { id: 'a', version: 3, attributes: [], variationPrices: [{ variantId: 'v2', price: 5990 }] },
    ])
    const bad = toGridItems(setVariantPrices({}, r, { v2: 'abc' }))
    expect(bad.items).toEqual([])
    expect(bad.errors.a).toMatch(/variação inválido/)
  })
})
