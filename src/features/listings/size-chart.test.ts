import { describe, expect, it } from 'vitest'
import type { SizeGridField, SizeGridSpec } from './listings-api'
import {
  cleanRow,
  fieldLabel,
  initialRows,
  listingSizes,
  rowFieldsFor,
  sizeKey,
  sizesOutside,
} from './size-chart'

const field = (overrides: Partial<SizeGridField>): SizeGridField => ({
  id: 'X',
  label: 'X',
  range: null,
  kind: 'text',
  required: false,
  values: [],
  units: [],
  defaultUnit: null,
  measureType: null,
  ...overrides,
})

const spec: SizeGridSpec = {
  domainId: 'T_SHIRTS',
  maxRows: 75,
  chartFields: [],
  mainCandidates: ['SIZE'],
  measureTypes: ['BODY_MEASURE', 'CLOTHING_MEASURE'],
  rowFields: [
    field({ id: 'SIZE', label: 'Tamanho na etiqueta', required: true }),
    field({
      id: 'FILTRABLE_SIZE',
      label: 'Equivalências',
      kind: 'list',
      values: [
        { id: '13853813', name: 'P' },
        { id: '12917795', name: 'M' },
      ],
    }),
    field({
      id: 'CHEST_FROM',
      label: 'Contorno do peito',
      range: 'from',
      kind: 'measure',
      measureType: 'BODY_MEASURE',
    }),
    field({
      id: 'GARMENT_FROM',
      label: 'Largura do peito da roupa',
      range: 'to',
      kind: 'measure',
      measureType: 'CLOTHING_MEASURE',
    }),
  ],
}

describe('tabela de medidas', () => {
  it('colunas do tipo de medida escolhido, com "de" e "até"', () => {
    expect(rowFieldsFor(spec, 'BODY_MEASURE').map(fieldLabel)).toEqual([
      'Tamanho na etiqueta',
      'Equivalências',
      'Contorno do peito (de)',
    ])
    expect(rowFieldsFor(spec, 'CLOTHING_MEASURE').map(fieldLabel)).toEqual([
      'Tamanho na etiqueta',
      'Equivalências',
      'Largura do peito da roupa (até)',
    ])
  })

  it('mesma regra de tamanho do servidor', () => {
    expect(sizeKey(' 38 BR ')).toBe('38')
    expect(sizeKey('38,5')).toBe('38.5')
    expect(sizeKey('gg')).toBe(sizeKey('GG'))
  })

  it('tamanhos das variações ativas ligadas à coluna, sem repetir', () => {
    const listing = {
      attributes: [],
      variationMapping: [
        { name: 'Cor', attributeId: 'COLOR' },
        { name: 'Tamanho', attributeId: 'SIZE' },
      ],
    }
    const variant = (cor: string, tamanho: string, status = 'active') => ({
      status,
      attributes: [
        { name: 'Cor', value: cor },
        { name: 'Tamanho', value: tamanho },
      ],
    })
    expect(
      listingSizes(
        listing,
        [
          variant('Azul', 'P'),
          variant('Azul', 'M'),
          variant('Preto', 'p'),
          variant('Preto', 'GG', 'archived'),
        ],
        'SIZE',
      ),
    ).toEqual(['P', 'M'])
  })

  it('sem variação de tamanho: o atributo do anúncio', () => {
    expect(
      listingSizes(
        { attributes: [{ id: 'SIZE', valueId: null, valueName: 'M' }], variationMapping: [] },
        [{ attributes: [] }],
        'SIZE',
      ),
    ).toEqual(['M'])
    expect(listingSizes({ attributes: [], variationMapping: [] }, [], 'SIZE')).toEqual([])
  })

  it('tamanhos fora da tabela', () => {
    const chart = {
      rows: [
        { id: '1:1', size: 'P' },
        { id: '1:2', size: 'M' },
      ],
    }
    expect(sizesOutside(chart, ['p', 'M', 'G'])).toEqual(['G'])
  })

  it('linhas iniciais: uma por tamanho, com a equivalência de mesmo nome', () => {
    const fields = rowFieldsFor(spec, 'BODY_MEASURE')
    expect(initialRows(['P', 'M', 'XG'], fields, 'SIZE')).toEqual([
      { SIZE: 'P', FILTRABLE_SIZE: '13853813' },
      { SIZE: 'M', FILTRABLE_SIZE: '12917795' },
      { SIZE: 'XG' },
    ])
    expect(initialRows([], fields, 'SIZE')).toEqual([{ SIZE: '' }])
  })

  it('envia só o que foi preenchido', () => {
    expect(cleanRow({ SIZE: ' P ', CHEST_FROM: '', X: '  ' })).toEqual({ SIZE: 'P' })
  })
})
