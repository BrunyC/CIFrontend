import { describe, expect, it } from 'vitest'
import {
  canCreateProduct,
  canGroup,
  groupDraftErrors,
  groupSummary,
  hasGroupErrors,
  type GroupDraft,
  createSummary,
  importSummary,
  mlStatusLabel,
  normalizeSkuInput,
  skuInputError,
  stockDiffers,
  variationProducts,
  variationsSummary,
} from './imported-items'
import type {
  GroupReport,
  ImportedVariation,
  ImportStatus,
  ProductFromItemResult,
} from './imported-items-api'

const status: ImportStatus = {
  mlUserId: '1',
  status: 'done',
  startedAt: '2026-12-10T20:41:37Z',
  finishedAt: '2026-12-10T20:41:38Z',
  read: 1,
  skipped: 4,
  counts: { linked: 1, no_sku: 0, sku_not_found: 0, variations: 0 },
  error: null,
}

describe('anúncios importados', () => {
  it('resumo da importação', () => {
    expect(importSummary(status)).toBe(
      '1 anúncio importado · 1 vinculado · 4 já eram da plataforma',
    )
    expect(
      importSummary({
        ...status,
        skipped: 0,
        counts: { linked: 2, no_sku: 1, sku_not_found: 3, variations: 0 },
      }),
    ).toBe('6 anúncios importados · 2 vinculados')
    expect(importSummary({ ...status, status: 'running', read: 0 })).toBe(
      'Lendo anúncios no Mercado Livre…',
    )
    expect(importSummary({ ...status, status: 'running', read: 40 })).toBe(
      'Lendo anúncios no Mercado Livre: 40 lidos…',
    )
    expect(importSummary({ ...status, status: 'failed', error: 'ML fora do ar' })).toBe(
      'A importação falhou: ML fora do ar',
    )
  })

  it('situação no ML e estoque diferente', () => {
    expect(mlStatusLabel('paused')).toBe('Pausado')
    expect(mlStatusLabel('xyz')).toBe('xyz')
    expect(stockDiffers({ available: 19, mlQuantity: 4 })).toBe(true)
    expect(stockDiffers({ available: 4, mlQuantity: 4 })).toBe(false)
    expect(stockDiffers({ available: null, mlQuantity: 4 })).toBe(false)
  })

  it('variações vinculadas e produtos delas', () => {
    const variation = (id: string, productId: string | null): ImportedVariation => ({
      mlVariationId: id,
      label: id,
      sku: id,
      mlQuantity: 1,
      link: productId
        ? { variantId: `v-${id}`, productId, productName: `Produto ${productId}`, label: id }
        : null,
      available: productId ? 1 : null,
      stockQuantity: null,
      stockError: null,
    })
    expect(variationsSummary({ variations: [] })).toBeNull()
    expect(variationsSummary({ variations: [variation('1', 'p1')] })).toBe('1 variação vinculada')
    const mixed = [variation('1', 'p1'), variation('2', 'p1'), variation('3', null)]
    expect(variationsSummary({ variations: mixed })).toBe('2 de 3 variações vinculadas')
    expect(variationsSummary({ variations: mixed.slice(0, 2) })).toBe('2 variações vinculadas')
    expect(variationProducts({ variations: [...mixed, variation('4', 'p2')] })).toEqual([
      { productId: 'p1', productName: 'Produto p1' },
      { productId: 'p2', productName: 'Produto p2' },
    ])
  })
})

const result = (status: ProductFromItemResult['status']): ProductFromItemResult => ({
  id: status,
  mlItemId: 'MLB1',
  title: 'Caneca',
  name: 'Caneca',
  sku: 'CANECA',
  status,
  message: null,
  images: 0,
  writesMlSku: false,
  stockEntry: null,
  variants: 0,
  variationSkus: [],
})

describe('criar produtos dos anúncios', () => {
  it('só anúncio com SKU fora do catálogo ou sem SKU', () => {
    expect(canCreateProduct({ linkState: 'sku_not_found' })).toBe(true)
    expect(canCreateProduct({ linkState: 'no_sku' })).toBe(true)
    expect(canCreateProduct({ linkState: 'linked' })).toBe(false)
    expect(canCreateProduct({ linkState: 'variations' })).toBe(true)
  })

  it('confere o SKU digitado', () => {
    expect(normalizeSkuInput('  caneca-1 ')).toBe('CANECA-1')
    expect(skuInputError('caneca-1')).toBeNull()
    expect(skuInputError('  ')).toBe('Informe o SKU')
    expect(skuInputError('com espaço')).toMatch(/letras, números/)
    expect(skuInputError('-caneca')).toMatch(/letras, números/)
  })

  it('resume a prévia e o resultado', () => {
    expect(
      createSummary({
        dryRun: true,
        items: [result('create'), result('create'), result('link'), result('error')],
        imageImportId: null,
        stockError: null,
      }),
    ).toBe('2 produtos a criar · 1 anúncio a vincular · 1 com problema')
    expect(
      createSummary({
        dryRun: false,
        items: [result('created')],
        imageImportId: null,
        stockError: null,
      }),
    ).toBe('1 produto criado')
    expect(
      createSummary({
        dryRun: true,
        items: [result('error')],
        imageImportId: null,
        stockError: null,
      }),
    ).toBe('1 com problema')
  })
})

describe('produto com variações a partir de vários anúncios', () => {
  const draft = (over: Partial<GroupDraft> = {}): GroupDraft => ({
    name: 'Camiseta Básica',
    attributes: ['Cor'],
    items: [
      { id: 'a', mlSku: 'CAM-AZ', sku: '', values: ['Azul'] },
      { id: 'b', mlSku: null, sku: 'cam-pr', values: ['Preta'] },
    ],
    ...over,
  })

  it('só anúncio simples e sem vínculo entra no grupo', () => {
    expect(canGroup({ linkState: 'no_sku', variationCount: 0 })).toBe(true)
    expect(canGroup({ linkState: 'sku_not_found', variationCount: 0 })).toBe(true)
    expect(canGroup({ linkState: 'linked', variationCount: 0 })).toBe(false)
    expect(canGroup({ linkState: 'variations', variationCount: 2 })).toBe(false)
  })

  it('confere nome, atributos, SKU e combinações', () => {
    expect(hasGroupErrors(groupDraftErrors(draft()))).toBe(false)
    expect(groupDraftErrors(draft({ name: 'x' })).name).toMatch(/entre 2 e 150/)
    expect(groupDraftErrors(draft({ attributes: [''] })).attributes).toMatch(/nome a cada/)
    expect(groupDraftErrors(draft({ attributes: ['Cor', 'cor'] })).attributes).toBe(
      'Atributo repetido',
    )
    const repeated = draft({
      items: [
        { id: 'a', mlSku: 'A', sku: '', values: ['Azul'] },
        { id: 'b', mlSku: 'B', sku: '', values: [' azul '] },
      ],
    })
    expect(groupDraftErrors(repeated).items).toEqual({
      a: null,
      b: 'Mesma combinação de outro anúncio',
    })
    const noSku = draft({
      items: [
        { id: 'a', mlSku: null, sku: '', values: ['Azul'] },
        { id: 'b', mlSku: 'B', sku: '', values: [''] },
      ],
    })
    expect(groupDraftErrors(noSku).items).toEqual({ a: 'Informe o SKU', b: 'Preencha os valores' })
  })

  it('resumo', () => {
    const report: GroupReport = {
      dryRun: true,
      status: 'create',
      name: 'Camiseta',
      message: null,
      items: [
        {
          id: 'a',
          mlItemId: 'MLB1',
          title: 'A',
          sku: 'A',
          values: ['Azul'],
          status: 'ok',
          message: null,
          writesMlSku: false,
          stockEntry: 3,
        },
        {
          id: 'b',
          mlItemId: 'MLB2',
          title: 'B',
          sku: 'B',
          values: ['Preta'],
          status: 'ok',
          message: null,
          writesMlSku: false,
          stockEntry: 2,
        },
      ],
      images: 3,
      imageImportId: null,
      stockError: null,
    }
    expect(groupSummary(report)).toBe('Pronto para criar com 2 variações e 3 fotos')
    expect(groupSummary({ ...report, status: 'created' })).toBe(
      'Produto criado com 2 variações e anúncios vinculados; 5 no estoque',
    )
    expect(groupSummary({ ...report, status: 'error', message: 'Nome já usado' })).toBe(
      'Nome já usado',
    )
  })
})
