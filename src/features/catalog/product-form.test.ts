import { describe, expect, it } from 'vitest'
import type { ProductDetail } from './catalog-api'
import {
  ibsCbsRequired,
  missingFiscalFields,
  emptyFormValues,
  prefilledFormValues,
  isValidGtin,
  generateVariants,
  kitCost,
  productFormSchema,
  splitValues,
  suggestSku,
  toFormValues,
  toProductInput,
  type ProductFormValues,
  type VariantDraft,
  saleCfops,
  SUGGESTED_ST_ITEM_TAX,
} from './product-form'

describe('product-form', () => {
  it('splitValues remove vazios e repetidos', () => {
    expect(splitValues(' P, M,, g, m ')).toEqual(['P', 'M', 'g'])
  })

  it('suggestSku remove acentos e símbolos', () => {
    expect(suggestSku('Camiseta Básica!', ['Azul Claro', 'GG'])).toBe(
      'CAMISETA-BASICA-AZUL-CLARO-GG',
    )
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
      expect(kept).toMatchObject({
        id: 'v1',
        sku: 'MEU-SKU',
        barcode: '7891234567895',
        imageKeys: ['k1'],
      })
      const created = result.variants.find((v) => v.key === 'preto|m')
      expect(created).toMatchObject({
        sku: 'CAMISETA-PRETO-M',
        price: '49,90',
        costPrice: '15,00',
        imageKeys: [],
      })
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
        {
          key: '',
          attributes: [],
          sku: 'CAN-1',
          barcode: '',
          costPrice: '10',
          price: '',
          imageKeys: [],
        },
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
      model: null,
      condition: 'new',
      warranty: { type: 'none', duration: null, unit: null },
      package: null,
      fiscal: {
        ncm: null,
        origin: null,
        cest: null,
        cfopInState: null,
        cfopOutOfState: null,
        csosn: null,
        ibsCbsCst: null,
        ibsCbsClassTrib: null,
      },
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
      model: 'M1',
      condition: 'used',
      warranty: { type: 'factory', duration: 12, unit: 'months' },
      package: { weightGrams: 450, lengthCm: 15, widthCm: 12, heightCm: 10 },
      fiscal: {
        ncm: '61091000',
        origin: 2,
        cest: '2803800',
        cfopInState: '5102',
        cfopOutOfState: '6102',
        csosn: '102',
        ibsCbsCst: '000',
        ibsCbsClassTrib: '000001',
      },
      kind: 'standard',
      status: 'active',
      variationAttributes: ['Cor'],
      images: [],
      version: 3,
      createdAt: '',
      updatedAt: '',
      variants: [
        {
          id: 'a',
          sku: 'A',
          status: 'active',
          attributes: [{ name: 'Cor', value: 'Azul' }],
          barcode: null,
          costPrice: 1500,
          price: null,
          components: [],
          imageKeys: [],
        },
        {
          id: 'b',
          sku: 'B',
          status: 'archived',
          attributes: [{ name: 'Cor', value: 'Verde' }],
          barcode: null,
          costPrice: null,
          price: null,
          components: [],
          imageKeys: [],
        },
        {
          id: 'c',
          sku: 'C',
          status: 'active',
          attributes: [{ name: 'Cor', value: 'Preto' }],
          barcode: null,
          costPrice: null,
          price: 4990,
          components: [],
          imageKeys: [],
        },
      ],
    }
    const values = toFormValues(product)
    expect(values.attributes).toEqual([{ name: 'Cor', values: 'Azul, Preto' }])
    expect(values.variants.map((v) => v.id)).toEqual(['a', 'c'])
    expect(values.variants[0].costPrice).toBe('15,00')
    expect(values).toMatchObject({
      model: 'M1',
      condition: 'used',
      warrantyType: 'factory',
      warrantyDuration: '12',
      warrantyUnit: 'months',
      weightKg: '0,45',
      lengthCm: '15',
      ncm: '6109.10.00',
      origin: '2',
      cest: '28.038.00',
    })
  })

  it('dados fiscais: aceita com pontos, envia só dígitos; vazio vira null', () => {
    const values: ProductFormValues = {
      ...emptyFormValues(),
      name: 'Caneca',
      ncm: ' 6912.00.00 ',
      origin: '0',
      cest: '',
      cfopInState: '5.405',
      cfopOutOfState: ' 6404 ',
      csosn: '500',
      ibsCbsCst: '000',
      ibsCbsClassTrib: '000.001',
      variants: [{ ...emptyFormValues().variants[0], sku: 'C1' }],
    }
    expect(toProductInput(values, 'standard').fiscal).toEqual({
      ncm: '69120000',
      origin: 0,
      cest: null,
      cfopInState: '5405',
      cfopOutOfState: '6404',
      csosn: '500',
      ibsCbsCst: '000',
      ibsCbsClassTrib: '000001',
    })
    expect(toProductInput(emptyFormValues(), 'standard').fiscal).toEqual({
      ncm: null,
      origin: null,
      cest: null,
      cfopInState: null,
      cfopOutOfState: null,
      csosn: null,
      ibsCbsCst: null,
      ibsCbsClassTrib: null,
    })
  })

  it('valida NCM, CEST e o dígito verificador do GTIN', () => {
    const base: ProductFormValues = {
      ...emptyFormValues(),
      name: 'Caneca',
      variants: [{ ...emptyFormValues().variants[0], sku: 'C1' }],
    }
    const errorsOf = (over: Partial<ProductFormValues>, barcode = '') => {
      const result = productFormSchema('standard').safeParse({
        ...base,
        ...over,
        variants: [{ ...base.variants[0], barcode }],
      })
      return result.success ? [] : result.error.issues.map((i) => i.path.join('.'))
    }
    expect(errorsOf({ ncm: '6109.10.00', cest: '28.038.00' }, '7891234567895')).toEqual([])
    expect(errorsOf({ ncm: '6109.10' })).toEqual(['ncm'])
    expect(errorsOf({ ncm: 'abcdefgh' })).toEqual(['ncm'])
    expect(errorsOf({ cest: '123' })).toEqual(['cest'])
    expect(errorsOf({ cfopInState: '5102', cfopOutOfState: '6102' })).toEqual([])
    expect(errorsOf({ cfopInState: '6102', cfopOutOfState: '5102' })).toEqual([
      'cfopInState',
      'cfopOutOfState',
    ])
    expect(errorsOf({ ibsCbsCst: '000', ibsCbsClassTrib: '000001' })).toEqual([])
    expect(errorsOf({ ibsCbsCst: '00' })).toEqual(['ibsCbsCst'])
    expect(errorsOf({ ibsCbsCst: '000', ibsCbsClassTrib: '200001' })).toEqual(['ibsCbsClassTrib'])
    expect(errorsOf({ ibsCbsClassTrib: '000001' })).toEqual(['ibsCbsCst'])
    expect(errorsOf({}, '7891234567890')).toEqual(['variants.0.barcode'])
    expect(isValidGtin('96385074')).toBe(true)
    expect(isValidGtin('17891234567892')).toBe(true)
    expect(isValidGtin('1234567890')).toBe(false)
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

describe('dados mestres', () => {
  const base = (): ProductFormValues => ({
    ...emptyFormValues(),
    name: 'Caneca',
    variants: [
      { key: '', attributes: [], sku: 'C1', barcode: '', costPrice: '', price: '', imageKeys: [] },
    ],
  })

  it('converte peso em kg para gramas e garantia em número', () => {
    const input = toProductInput(
      {
        ...base(),
        model: ' CB-300 ',
        warrantyType: 'seller',
        warrantyDuration: '90',
        warrantyUnit: 'days',
        weightKg: '0,455',
        lengthCm: '15',
        widthCm: '12',
        heightCm: '10',
      },
      'standard',
    )
    expect(input).toMatchObject({
      model: 'CB-300',
      warranty: { type: 'seller', duration: 90, unit: 'days' },
      package: { weightGrams: 455, lengthCm: 15, widthCm: 12, heightCm: 10 },
    })
  })

  it('sem garantia ignora o prazo digitado', () => {
    const input = toProductInput(
      { ...base(), warrantyType: 'none', warrantyDuration: '30' },
      'standard',
    )
    expect(input.warranty).toEqual({ type: 'none', duration: null, unit: null })
  })

  const issues = (values: ProductFormValues) =>
    productFormSchema('standard')
      .safeParse(values)
      .error?.issues.map((i) => `${i.path.join('.')}: ${i.message}`) ?? []

  it('garantia exige prazo dentro do limite da unidade', () => {
    expect(issues({ ...base(), warrantyType: 'seller', warrantyDuration: '' })).toEqual([
      'warrantyDuration: Informe de 1 a 1095 dias',
    ])
    expect(
      issues({ ...base(), warrantyType: 'seller', warrantyDuration: '11', warrantyUnit: 'years' }),
    ).toEqual(['warrantyDuration: Informe de 1 a 10 anos'])
  })

  it('embalagem é tudo ou nada, com limites', () => {
    expect(issues({ ...base(), weightKg: '0,3' })).toEqual([
      'lengthCm: Preencha também este campo',
      'widthCm: Preencha também este campo',
      'heightCm: Preencha também este campo',
    ])
    expect(
      issues({ ...base(), weightKg: '250', lengthCm: '10,5', widthCm: '10', heightCm: '600' }),
    ).toEqual([
      'weightKg: Use kg, de 0,001 a 200',
      'lengthCm: Número inteiro de 1 a 500',
      'heightCm: Número inteiro de 1 a 500',
    ])
  })
})

describe('missingFiscalFields', () => {
  const complete = {
    ncm: '6912.00.00',
    origin: '0',
    cfopInState: '5102',
    cfopOutOfState: '6102',
    csosn: '102',
    ibsCbsCst: '000',
    ibsCbsClassTrib: '000001',
  }
  const before = new Date('2026-12-12T12:00:00-03:00')
  const after = new Date('2027-01-01T00:00:00-03:00')

  it('produto completo: nada falta', () => {
    expect(missingFiscalFields(complete, after)).toEqual([])
  })

  it('lista o que está vazio na ordem da tela (origem 0 conta como preenchida)', () => {
    expect(
      missingFiscalFields({ ...complete, ncm: ' ', cfopOutOfState: '', csosn: '' }, before),
    ).toEqual(['ncm', 'cfopOutOfState', 'csosn'])
    expect(missingFiscalFields({ ...complete, origin: '' }, before)).toEqual(['origin'])
  })

  it('CFOP/CSOSN ou IBS/CBS todo em branco usa o padrão da empresa', () => {
    expect(
      missingFiscalFields(
        {
          ...complete,
          cfopInState: '',
          cfopOutOfState: '',
          csosn: '',
          ibsCbsCst: '',
          ibsCbsClassTrib: '',
        },
        after,
      ),
    ).toEqual([])
  })

  it('IBS/CBS só conta a partir de 01/01/2027 (horário de Brasília)', () => {
    const noIbs = { ...complete, ibsCbsCst: '000', ibsCbsClassTrib: '' }
    expect(missingFiscalFields(noIbs, before)).toEqual([])
    expect(missingFiscalFields(noIbs, after)).toEqual(['ibsCbsClassTrib'])
    expect(ibsCbsRequired(new Date('2027-01-01T02:59:59Z'))).toBe(false)
    expect(ibsCbsRequired(new Date('2027-01-01T03:00:00Z'))).toBe(true)
  })
})

describe('CFOPs de venda', () => {
  it('separa os do mesmo estado (5) e de outro estado (6)', () => {
    expect(saleCfops('in_state').map((c) => c.code)).toEqual(['5101', '5102', '5403', '5405'])
    expect(saleCfops('out_of_state').every((c) => c.code.startsWith('6'))).toBe(true)
    expect(saleCfops('out_of_state').map((c) => c.code)).toContain('6404')
  })

  it('sugestão com ST usa 5405, 6404 e CSOSN 500', () => {
    expect(SUGGESTED_ST_ITEM_TAX).toEqual({
      cfopInState: '5405',
      cfopOutOfState: '6404',
      csosn: '500',
    })
  })
})

describe('produto novo preenchido pela nota do fornecedor', () => {
  it('traz nome, SKU, código de barras, NCM, CEST, origem e custo', () => {
    const values = prefilledFormValues(
      new URLSearchParams({
        nome: 'Batom vermelho',
        sku: 'FOR-1',
        ean: '7891234567895',
        ncm: '33041000',
        cest: '2003700',
        origem: '2',
        custo: '1000',
      }),
    )
    expect(values.name).toBe('Batom vermelho')
    expect(values.ncm).toBe('3304.10.00')
    expect(values.cest).toBe('2003700')
    expect(values.origin).toBe('2')
    expect(values.variants[0]).toMatchObject({
      sku: 'FOR-1',
      barcode: '7891234567895',
      costPrice: '10,00',
    })
  })

  it('o que não vale fica em branco', () => {
    const values = prefilledFormValues(
      new URLSearchParams({ nome: 'Item', sku: 'com espaço', ean: '123', ncm: '12', origem: '9' }),
    )
    expect(values.variants[0]).toMatchObject({ sku: '', barcode: '' })
    expect(values.ncm).toBe('')
    expect(values.origin).toBe('')
  })

  it('sem nome: formulário vazio', () => {
    expect(prefilledFormValues(new URLSearchParams())).toEqual(emptyFormValues())
  })
})
