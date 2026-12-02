import { describe, expect, it } from 'vitest'
import type { ProductDetail } from './catalog-api'
import {
  emptyFormValues,
  generateVariants,
  kitCost,
  productFormSchema,
  splitValues,
  suggestSku,
  toFormValues,
  toProductInput,
  type ProductFormValues,
  type VariantDraft,
} from './product-form'

describe('product-form', () => {
  it('splitValues remove vazios e repetidos', () => {
    expect(splitValues(' P, M,, g, m ')).toEqual(['P', 'M', 'g'])
  })

  it('suggestSku remove acentos e símbolos', () => {
    expect(suggestSku('Camiseta Básica!', ['Azul Claro', 'GG'])).toBe('CAMISETA-BASICA-AZUL-CLARO-GG')
  })

  describe('generateVariants', () => {
    const attrs = [
      { name: 'Cor', values: 'Azul, Preto' },
      { name: 'Tamanho', values: 'P, M' },
    ]

    it('gera todas as combinações', () => {
      const result = generateVariants('Camiseta', attrs, [])
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.variants.map((v) => v.sku)).toEqual([
        'CAMISETA-AZUL-P',
        'CAMISETA-AZUL-M',
        'CAMISETA-PRETO-P',
        'CAMISETA-PRETO-M',
      ])
      expect(result.variants[0].attributes).toEqual([
        { name: 'Cor', value: 'Azul' },
        { name: 'Tamanho', value: 'P' },
      ])
    })

    it('mantém os dados das combinações que já existiam e copia preços para as novas', () => {
      const existing: VariantDraft[] = [
        {
          id: 'v1',
          key: 'azul|p',
          attributes: [],
          sku: 'MEU-SKU',
          barcode: '7891234567895',
          costPrice: '15,00',
          price: '49,90',
          imageKeys: ['k1'],
        },
      ]
      const result = generateVariants('Camiseta', attrs, existing)
      if (!result.ok) throw new Error(result.message)
      const kept = result.variants.find((v) => v.key === 'azul|p')
      expect(kept).toMatchObject({ id: 'v1', sku: 'MEU-SKU', barcode: '7891234567895', imageKeys: ['k1'] })
      const created = result.variants.find((v) => v.key === 'preto|m')
      expect(created).toMatchObject({ sku: 'CAMISETA-PRETO-M', price: '49,90', costPrice: '15,00', imageKeys: [] })
      expect(created?.id).toBeUndefined()
    })

    it('recusa mais de 200 combinações', () => {
      const many = Array.from({ length: 15 }, (_, i) => `V${i}`).join(',')
      const result = generateVariants(
        'X',
        [
          { name: 'A', values: many },
          { name: 'B', values: many },
        ],
        [],
      )
      expect(result).toEqual({ ok: false, message: expect.stringContaining('225') })
    })

    it('exige nome e valores', () => {
      expect(generateVariants('X', [{ name: 'Cor', values: ' , ' }], []).ok).toBe(false)
    })
  })

  describe('schema', () => {
    const valid = (): ProductFormValues => ({
      ...emptyFormValues(),
      name: 'Caneca',
      variants: [
        { key: '', attributes: [], sku: 'CAN-1', barcode: '', costPrice: '10', price: '', imageKeys: [] },
      ],
    })

    it('aceita produto simples válido', () => {
      expect(productFormSchema('standard').safeParse(valid()).success).toBe(true)
    })

    it('valida SKU, código de barras e dinheiro', () => {
      const values = valid()
      values.variants[0] = { ...values.variants[0], sku: 'com espaço', barcode: '12', price: 'abc' }
      const result = productFormSchema('standard').safeParse(values)
      const paths = result.error?.issues.map((i) => i.path.join('.'))
      expect(paths).toEqual(
        expect.arrayContaining(['variants.0.sku', 'variants.0.barcode', 'variants.0.price']),
      )
    })

    it('kit exige componentes', () => {
      const result = productFormSchema('kit').safeParse(valid())
      expect(result.error?.issues[0]).toMatchObject({
        path: ['components'],
        message: 'Adicione ao menos um produto ao kit',
      })
    })

    it('exige regerar variações quando os atributos mudam', () => {
      const values: ProductFormValues = {
        ...valid(),
        hasVariations: true,
        attributes: [{ name: 'Cor', values: 'Azul' }],
      }
      const result = productFormSchema('standard').safeParse(values)
      expect(result.error?.issues.some((i) => i.message.includes('Gerar variações'))).toBe(true)
    })

    it('acusa SKU repetido entre variações', () => {
      const values: ProductFormValues = {
        ...valid(),
        hasVariations: true,
        attributes: [{ name: 'Cor', values: 'Azul, Preto' }],
        variants: ['Azul', 'Preto'].map((cor) => ({
          key: cor.toLowerCase(),
          attributes: [{ name: 'Cor', value: cor }],
          sku: 'mesmo',
          barcode: '',
          costPrice: '',
          price: '',
          imageKeys: [],
        })),
      }
      const result = productFormSchema('standard').safeParse(values)
      expect(result.error?.issues).toEqual(
        expect.arrayContaining([expect.objectContaining({ path: ['variants', 1, 'sku'] })]),
      )
    })
  })

  it('toProductInput converte dinheiro em centavos e omite atributos em produto simples', () => {
    const input = toProductInput(
      {
        ...emptyFormValues(),
        name: ' Caneca ',
        brand: '',
        variants: [
          {
            key: '',
            attributes: [],
            sku: 'can-1',
            barcode: '',
            costPrice: '12,50',
            price: '39,9',
            imageKeys: ['ignorada'],
          },
        ],
      },
      'standard',
    )
    expect(input).toEqual({
      name: 'Caneca',
      brand: null,
      description: null,
      variationAttributes: [],
      images: [],
      variants: [
        {
          sku: 'CAN-1',
          attributes: [],
          barcode: null,
          costPrice: 1250,
          price: 3990,
          components: [],
          imageKeys: [],
        },
      ],
    })
  })

  it('toFormValues ignora variações arquivadas e monta os valores dos atributos', () => {
    const product: ProductDetail = {
      id: 'p1',
      name: 'Camiseta',
      description: null,
      brand: null,
      kind: 'standard',
      status: 'active',
      variationAttributes: ['Cor'],
      images: [],
      version: 3,
      createdAt: '',
      updatedAt: '',
      variants: [
        { id: 'a', sku: 'A', status: 'active', attributes: [{ name: 'Cor', value: 'Azul' }], barcode: null, costPrice: 1500, price: null, components: [], imageKeys: [] },
        { id: 'b', sku: 'B', status: 'archived', attributes: [{ name: 'Cor', value: 'Verde' }], barcode: null, costPrice: null, price: null, components: [], imageKeys: [] },
        { id: 'c', sku: 'C', status: 'active', attributes: [{ name: 'Cor', value: 'Preto' }], barcode: null, costPrice: null, price: 4990, components: [], imageKeys: [] },
      ],
    }
    const values = toFormValues(product)
    expect(values.attributes).toEqual([{ name: 'Cor', values: 'Azul, Preto' }])
    expect(values.variants.map((v) => v.id)).toEqual(['a', 'c'])
    expect(values.variants[0].costPrice).toBe('15,00')
  })

  it('kitCost soma custo x quantidade e é null se faltar custo', () => {
    const c = (costPrice: number | null, quantity: number) => ({
      variantId: 'x',
      quantity,
      productName: '',
      sku: '',
      attributes: [],
      costPrice,
      imageUrl: null,
    })
    expect(kitCost([c(1500, 3), c(200, 1)])).toBe(4700)
    expect(kitCost([c(1500, 3), c(null, 1)])).toBeNull()
  })
})
