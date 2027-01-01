import { z } from 'zod'
import { centsToInput, parseMoneyInput } from '@/lib/money'
import { formatDecimalInput, parseDecimalInput } from '@/lib/number'
import type {
  FiscalOrigin,
  PackageDimensions,
  ProductCondition,
  ProductDetail,
  ProductFiscal,
  ProductInput,
  ProductKind,
  VariantAttribute,
  VariantInput,
  Warranty,
  WarrantyType,
  WarrantyUnit,
} from './catalog-api'

/** Mesmos limites do backend (catalog). */
export const MAX_ATTRIBUTES = 3
export const MAX_VARIANTS = 200
export const MAX_COMPONENTS = 20
export const MAX_IMAGES = 12
export const MAX_DESCRIPTION = 20_000
export const MAX_MODEL = 60
export const WARRANTY_MAX: Record<WarrantyUnit, number> = { days: 1095, months: 120, years: 10 }
const UNIT_LABEL: Record<WarrantyUnit, string> = { days: 'dias', months: 'meses', years: 'anos' }

const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._\-/]*$/

export interface AttributeDraft {
  name: string
  /** Valores separados por vírgula, ex.: "P, M, G". */
  values: string
}

export interface ImageDraft {
  key: string
  /** URL para exibir (vinda da API ou do envio). */
  url: string
  width: number | null
  height: number | null
}

export interface VariantDraft {
  id?: string
  /** Identifica a combinação de valores (para manter os dados ao regerar). */
  key: string
  attributes: VariantAttribute[]
  sku: string
  barcode: string
  costPrice: string
  price: string
  /** Fotos desta variação, escolhidas da galeria do produto. */
  imageKeys: string[]
}

export interface ComponentDraft {
  variantId: string
  quantity: number
  productName: string
  sku: string
  attributes: VariantAttribute[]
  costPrice: number | null
  imageUrl: string | null
}

export interface ProductFormValues {
  name: string
  brand: string
  description: string
  model: string
  condition: ProductCondition
  warrantyType: WarrantyType
  /** Texto do campo; convertido para inteiro ao salvar. */
  warrantyDuration: string
  warrantyUnit: WarrantyUnit
  /** Peso em kg como digitado ("0,45"); vira gramas ao salvar. */
  weightKg: string
  lengthCm: string
  widthCm: string
  heightCm: string
  /** NCM como digitado ("6109.10.00"); vai só com os dígitos. */
  ncm: string
  /** Código da origem ("0" a "8"); vazio = não informada. */
  origin: string
  cest: string
  /** CFOP e CSOSN como digitados; vazio = não informado (vira pendência da nota). */
  cfopInState: string
  cfopOutOfState: string
  /** Código do CSOSN; vazio = não informado. */
  csosn: string
  /** IBS/CBS (reforma tributária) como digitados; vazio = não informado. */
  ibsCbsCst: string
  ibsCbsClassTrib: string
  hasVariations: boolean
  attributes: AttributeDraft[]
  /** Galeria do produto; a primeira é a foto principal. */
  images: ImageDraft[]
  variants: VariantDraft[]
  components: ComponentDraft[]
}

const moneyField = z
  .string()
  .refine((v) => parseMoneyInput(v) !== undefined, 'Valor inválido. Ex.: 49,90')

const variantSchema = z.object({
  id: z.string().optional(),
  key: z.string(),
  attributes: z.array(z.object({ name: z.string(), value: z.string() })),
  sku: z
    .string()
    .trim()
    .min(1, 'Informe o SKU')
    .max(60, 'Máximo de 60 caracteres')
    .regex(SKU_PATTERN, 'Use letras, números, ponto, hífen, barra ou sublinhado, sem espaços'),
  barcode: z
    .string()
    .trim()
    .refine((v) => !v || isValidGtin(v), 'Código inválido: confira os dígitos do EAN/GTIN'),
  costPrice: moneyField,
  price: moneyField,
  imageKeys: z.array(z.string()),
})

const componentSchema = z.object({
  variantId: z.string(),
  quantity: z
    .number({ error: 'Informe a quantidade' })
    .int('Use um número inteiro')
    .min(1, 'Mínimo 1')
    .max(999, 'Máximo 999'),
  productName: z.string(),
  sku: z.string(),
  attributes: z.array(z.object({ name: z.string(), value: z.string() })),
  costPrice: z.number().nullable(),
  imageUrl: z.string().nullable(),
})

export function productFormSchema(kind: ProductKind) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Informe o nome do produto')
        .max(150, 'Máximo de 150 caracteres'),
      brand: z.string().trim().max(80, 'Máximo de 80 caracteres'),
      description: z.string().max(MAX_DESCRIPTION, 'Máximo de 20.000 caracteres'),
      model: z.string().trim().max(MAX_MODEL, `Máximo de ${MAX_MODEL} caracteres`),
      condition: z.enum(['new', 'used', 'refurbished']),
      warrantyType: z.enum(['none', 'seller', 'factory']),
      warrantyDuration: z.string(),
      warrantyUnit: z.enum(['days', 'months', 'years']),
      weightKg: z.string(),
      lengthCm: z.string(),
      widthCm: z.string(),
      heightCm: z.string(),
      ncm: z
        .string()
        .refine((v) => /^(\d{8})?$/.test(onlyDigits(v)), 'Use os 8 dígitos. Ex.: 6109.10.00'),
      origin: z.string(),
      cest: z
        .string()
        .refine((v) => /^(\d{7})?$/.test(onlyDigits(v)), 'Use os 7 dígitos. Ex.: 28.038.00'),
      cfopInState: z
        .string()
        .refine((v) => /^(5\d{3})?$/.test(onlyDigits(v)), '4 dígitos começando com 5. Ex.: 5102'),
      cfopOutOfState: z
        .string()
        .refine((v) => /^(6\d{3})?$/.test(onlyDigits(v)), '4 dígitos começando com 6. Ex.: 6102'),
      csosn: z.string().refine((v) => v === '' || v in CSOSN_LABELS, 'CSOSN inválido'),
      ibsCbsCst: z
        .string()
        .refine((v) => /^(\d{3})?$/.test(onlyDigits(v)), 'Use os 3 dígitos. Ex.: 000'),
      ibsCbsClassTrib: z
        .string()
        .refine((v) => /^(\d{6})?$/.test(onlyDigits(v)), 'Use os 6 dígitos. Ex.: 000001'),
      hasVariations: z.boolean(),
      attributes: z.array(z.object({ name: z.string(), values: z.string() })),
      images: z
        .array(
          z.object({
            key: z.string(),
            url: z.string(),
            width: z.number().nullable(),
            height: z.number().nullable(),
          }),
        )
        .max(MAX_IMAGES, `Use no máximo ${MAX_IMAGES} fotos`),
      variants: z.array(variantSchema).min(1, 'Informe ao menos uma variação'),
      components: z.array(componentSchema),
    })
    .superRefine((data, ctx) => {
      validateWarranty(data, ctx)
      validatePackage(data, ctx)
      validateIbsCbs(data, ctx)
      if (data.hasVariations) {
        validateAttributes(data.attributes, ctx)
        const names = data.attributes.map((a) => a.name.trim().toLowerCase()).join('|')
        const generated = data.variants.every(
          (v) => v.attributes.map((a) => a.name.trim().toLowerCase()).join('|') === names,
        )
        if (!generated) {
          ctx.addIssue({
            code: 'custom',
            path: ['variants'],
            message: 'Os atributos mudaram: clique em "Gerar variações" para atualizar a lista',
          })
        }
      }

      const seen = new Map<string, number>()
      const rows = data.hasVariations ? data.variants : data.variants.slice(0, 1)
      rows.forEach((v, i) => {
        const sku = v.sku.trim().toUpperCase()
        if (!sku) return
        if (seen.has(sku)) {
          ctx.addIssue({ code: 'custom', path: ['variants', i, 'sku'], message: 'SKU repetido' })
        }
        seen.set(sku, i)
      })

      if (kind === 'kit') {
        if (data.components.length === 0) {
          ctx.addIssue({
            code: 'custom',
            path: ['components'],
            message: 'Adicione ao menos um produto ao kit',
          })
        }
        if (data.components.length > MAX_COMPONENTS) {
          ctx.addIssue({
            code: 'custom',
            path: ['components'],
            message: `O kit pode ter no máximo ${MAX_COMPONENTS} itens`,
          })
        }
      }
    })
}

function validateWarranty(
  data: Pick<ProductFormValues, 'warrantyType' | 'warrantyDuration' | 'warrantyUnit'>,
  ctx: z.RefinementCtx,
): void {
  if (data.warrantyType === 'none') return
  const max = WARRANTY_MAX[data.warrantyUnit]
  const value = data.warrantyDuration.trim()
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > max) {
    ctx.addIssue({
      code: 'custom',
      path: ['warrantyDuration'],
      message: `Informe de 1 a ${max} ${UNIT_LABEL[data.warrantyUnit]}`,
    })
  }
}

/** A classificação tributária começa pelo CST (os 3 primeiros dígitos). */
function validateIbsCbs(
  data: Pick<ProductFormValues, 'ibsCbsCst' | 'ibsCbsClassTrib'>,
  ctx: z.RefinementCtx,
): void {
  const cst = onlyDigits(data.ibsCbsCst)
  const classTrib = onlyDigits(data.ibsCbsClassTrib)
  if (classTrib.length !== 6) return
  if (!cst) {
    ctx.addIssue({ code: 'custom', path: ['ibsCbsCst'], message: 'Informe o CST' })
  } else if (cst.length === 3 && !classTrib.startsWith(cst)) {
    ctx.addIssue({
      code: 'custom',
      path: ['ibsCbsClassTrib'],
      message: `Deve começar pelo CST (${cst})`,
    })
  }
}

const PACKAGE_FIELDS = ['weightKg', 'lengthCm', 'widthCm', 'heightCm'] as const

/** Embalagem: tudo ou nada; peso de 0,001 a 200 kg; medidas inteiras de 1 a 500 cm. */
function validatePackage(
  data: Pick<ProductFormValues, (typeof PACKAGE_FIELDS)[number]>,
  ctx: z.RefinementCtx,
): void {
  const filled = PACKAGE_FIELDS.filter((f) => data[f].trim())
  if (filled.length === 0) return
  for (const field of PACKAGE_FIELDS) {
    if (!data[field].trim()) {
      ctx.addIssue({ code: 'custom', path: [field], message: 'Preencha também este campo' })
    }
  }
  if (data.weightKg.trim()) {
    const kg = parseDecimalInput(data.weightKg)
    if (kg == null || kg < 0.001 || kg > 200) {
      ctx.addIssue({ code: 'custom', path: ['weightKg'], message: 'Use kg, de 0,001 a 200' })
    }
  }
  for (const field of ['lengthCm', 'widthCm', 'heightCm'] as const) {
    const value = data[field].trim()
    if (value && (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 500)) {
      ctx.addIssue({ code: 'custom', path: [field], message: 'Número inteiro de 1 a 500' })
    }
  }
}

function validateAttributes(attributes: AttributeDraft[], ctx: z.RefinementCtx): void {
  if (attributes.length === 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['attributes'],
      message: 'Adicione ao menos um atributo (ex.: Cor, Tamanho)',
    })
    return
  }
  const names = new Set<string>()
  attributes.forEach((a, i) => {
    const name = a.name.trim()
    if (!name || name.length > 30) {
      ctx.addIssue({
        code: 'custom',
        path: ['attributes', i, 'name'],
        message: 'Informe um nome de até 30 caracteres',
      })
    } else if (names.has(name.toLowerCase())) {
      ctx.addIssue({
        code: 'custom',
        path: ['attributes', i, 'name'],
        message: 'Atributo repetido',
      })
    }
    names.add(name.toLowerCase())

    const values = splitValues(a.values)
    if (values.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['attributes', i, 'values'],
        message: 'Informe ao menos um valor',
      })
    } else if (values.some((v) => v.length > 50)) {
      ctx.addIssue({
        code: 'custom',
        path: ['attributes', i, 'values'],
        message: 'Cada valor pode ter até 50 caracteres',
      })
    }
  })
}

/** "P, M,, g, m" -> ["P", "M", "g"] (sem vazios e sem repetidos, ignorando maiúsculas). */
export function splitValues(values: string): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of values.split(',')) {
    const value = raw.trim()
    if (value && !seen.has(value.toLowerCase())) {
      seen.add(value.toLowerCase())
      result.push(value)
    }
  }
  return result
}

export function variantKey(attributes: VariantAttribute[]): string {
  return attributes.map((a) => a.value.trim().toLowerCase()).join('|')
}

/** "Camiseta Básica" -> "CAMISETA-BASICA". */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** SKU sugerido: nome do produto + valores da variação. */
export function suggestSku(productName: string, values: string[]): string {
  const base = slugify(productName).slice(0, 24).replace(/-+$/, '')
  return [base, ...values.map(slugify)].filter(Boolean).join('-').slice(0, 60).replace(/-+$/, '')
}

export type GenerateResult = { ok: true; variants: VariantDraft[] } | { ok: false; message: string }

/**
 * Gera uma variação para cada combinação dos valores dos atributos.
 * Combinações que já existiam mantêm SKU, preços e id; as novas recebem
 * um SKU sugerido e os preços da primeira variação existente.
 */
export function generateVariants(
  productName: string,
  attributes: AttributeDraft[],
  existing: VariantDraft[],
): GenerateResult {
  const parsed = attributes.map((a) => ({ name: a.name.trim(), values: splitValues(a.values) }))
  if (parsed.length === 0 || parsed.some((p) => !p.name || p.values.length === 0)) {
    return { ok: false, message: 'Preencha o nome e os valores de cada atributo' }
  }
  const total = parsed.reduce((n, p) => n * p.values.length, 1)
  if (total > MAX_VARIANTS) {
    return {
      ok: false,
      message: `Essa combinação gera ${total} variações. O máximo é ${MAX_VARIANTS}.`,
    }
  }

  const byKey = new Map(existing.map((v) => [v.key, v]))
  const template = existing[0]
  const combos = parsed.reduce<string[][]>(
    (acc, p) => acc.flatMap((combo) => p.values.map((value) => [...combo, value])),
    [[]],
  )

  return {
    ok: true,
    variants: combos.map((values) => {
      const attrs = values.map((value, i) => ({ name: parsed[i].name, value }))
      const key = variantKey(attrs)
      const previous = byKey.get(key)
      if (previous) return { ...previous, attributes: attrs }
      return {
        key,
        attributes: attrs,
        sku: suggestSku(productName, values),
        barcode: '',
        costPrice: template?.costPrice ?? '',
        price: template?.price ?? '',
        imageKeys: [],
      }
    }),
  }
}

export function emptyVariant(): VariantDraft {
  return {
    key: '',
    attributes: [],
    sku: '',
    barcode: '',
    costPrice: '',
    price: '',
    imageKeys: [],
  }
}

export function emptyFormValues(): ProductFormValues {
  return {
    name: '',
    brand: '',
    description: '',
    model: '',
    condition: 'new',
    warrantyType: 'none',
    warrantyDuration: '',
    warrantyUnit: 'days',
    weightKg: '',
    lengthCm: '',
    widthCm: '',
    heightCm: '',
    ncm: '',
    origin: '',
    cest: '',
    cfopInState: '',
    cfopOutOfState: '',
    csosn: '',
    ibsCbsCst: '',
    ibsCbsClassTrib: '',
    hasVariations: false,
    attributes: [],
    images: [],
    variants: [emptyVariant()],
    components: [],
  }
}

/** Produto da API -> valores do formulário (só variações ativas). */
export function toFormValues(product: ProductDetail): ProductFormValues {
  const active = product.variants.filter((v) => v.status === 'active')
  const hasVariations = product.variationAttributes.length > 0

  return {
    name: product.name,
    brand: product.brand ?? '',
    description: product.description ?? '',
    model: product.model ?? '',
    condition: product.condition,
    warrantyType: product.warranty.type,
    warrantyDuration: product.warranty.duration ? String(product.warranty.duration) : '',
    warrantyUnit: product.warranty.unit ?? 'days',
    weightKg: product.package ? formatDecimalInput(product.package.weightGrams / 1000) : '',
    lengthCm: product.package ? String(product.package.lengthCm) : '',
    widthCm: product.package ? String(product.package.widthCm) : '',
    heightCm: product.package ? String(product.package.heightCm) : '',
    ncm: formatNcm(product.fiscal.ncm),
    origin: product.fiscal.origin === null ? '' : String(product.fiscal.origin),
    cest: formatCest(product.fiscal.cest),
    cfopInState: product.fiscal.cfopInState ?? '',
    cfopOutOfState: product.fiscal.cfopOutOfState ?? '',
    csosn: product.fiscal.csosn ?? '',
    ibsCbsCst: product.fiscal.ibsCbsCst ?? '',
    ibsCbsClassTrib: product.fiscal.ibsCbsClassTrib ?? '',
    hasVariations,
    attributes: product.variationAttributes.map((name) => ({
      name,
      values: [
        ...new Set(
          active.flatMap((v) => v.attributes.filter((a) => a.name === name).map((a) => a.value)),
        ),
      ].join(', '),
    })),
    images: product.images.map((i) => ({ ...i })),
    variants: active.map((v) => ({
      id: v.id,
      key: variantKey(v.attributes),
      attributes: v.attributes,
      sku: v.sku,
      barcode: v.barcode ?? '',
      costPrice: centsToInput(v.costPrice),
      price: centsToInput(v.price),
      imageKeys: v.imageKeys,
    })),
    // A tela edita kits de uma variação (o caso comum).
    components:
      product.kind === 'kit'
        ? (active[0]?.components ?? []).map((c) => ({
            variantId: c.variantId,
            quantity: c.quantity,
            productName: c.productName ?? 'Produto removido',
            sku: c.sku ?? '—',
            attributes: c.attributes,
            costPrice: c.costPrice,
            imageUrl: c.imageUrl,
          }))
        : [],
  }
}

/** Valores do formulário (já validados) -> corpo da API. */
export function toProductInput(values: ProductFormValues, kind: ProductKind): ProductInput {
  const rows = values.hasVariations ? values.variants : values.variants.slice(0, 1)
  return {
    name: values.name.trim(),
    brand: values.brand.trim() || null,
    description: values.description.trim() || null,
    model: values.model.trim() || null,
    condition: values.condition,
    warranty: toWarranty(values),
    package: toPackage(values),
    fiscal: toFiscal(values),
    variationAttributes: values.hasVariations ? values.attributes.map((a) => a.name.trim()) : [],
    images: values.images.map(({ key, width, height }) => ({ key, width, height })),
    variants: rows.map((v): VariantInput => ({
      ...(v.id && { id: v.id }),
      sku: v.sku.trim().toUpperCase(),
      attributes: values.hasVariations ? v.attributes : [],
      barcode: v.barcode.trim() || null,
      costPrice: parseMoneyInput(v.costPrice) ?? null,
      price: parseMoneyInput(v.price) ?? null,
      components:
        kind === 'kit'
          ? values.components.map((c) => ({ variantId: c.variantId, quantity: c.quantity }))
          : [],
      // Produto simples usa a galeria inteira; só variações escolhem fotos.
      imageKeys: values.hasVariations ? v.imageKeys : [],
    })),
  }
}

function toWarranty(values: ProductFormValues): Warranty {
  return values.warrantyType === 'none'
    ? { type: 'none', duration: null, unit: null }
    : {
        type: values.warrantyType,
        duration: Number(values.warrantyDuration.trim()),
        unit: values.warrantyUnit,
      }
}

/** Peso em kg -> gramas. Tudo vazio -> null (validação garante tudo ou nada). */
function toPackage(values: ProductFormValues): PackageDimensions | null {
  if (!values.weightKg.trim()) return null
  return {
    weightGrams: Math.round((parseDecimalInput(values.weightKg) ?? 0) * 1000),
    lengthCm: Number(values.lengthCm),
    widthCm: Number(values.widthCm),
    heightCm: Number(values.heightCm),
  }
}

function toFiscal(values: ProductFormValues): ProductFiscal {
  return {
    ncm: onlyDigits(values.ncm) || null,
    origin: values.origin === '' ? null : (Number(values.origin) as FiscalOrigin),
    cest: onlyDigits(values.cest) || null,
    cfopInState: onlyDigits(values.cfopInState) || null,
    cfopOutOfState: onlyDigits(values.cfopOutOfState) || null,
    csosn: (values.csosn || null) as Csosn | null,
    ibsCbsCst: onlyDigits(values.ibsCbsCst) || null,
    ibsCbsClassTrib: onlyDigits(values.ibsCbsClassTrib) || null,
  }
}

/** Com ou sem pontos e espaços: as letras ficam (e a validação recusa). */
export function onlyDigits(value: string): string {
  const trimmed = value.trim()
  return /^[\d.\s-]*$/.test(trimmed) ? trimmed.replace(/\D/g, '') : trimmed
}

/** "61091000" -> "6109.10.00". */
export function formatNcm(ncm: string | null): string {
  return ncm ? ncm.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1.$2.$3') : ''
}

/** "2803800" -> "28.038.00". */
export function formatCest(cest: string | null): string {
  return cest ? cest.replace(/^(\d{2})(\d{3})(\d{2})$/, '$1.$2.$3') : ''
}

/**
 * GTIN (EAN-8, UPC-12, EAN-13 ou GTIN-14) com dígito verificador correto,
 * como confere o backend (a SEFAZ recusa a nota com GTIN inválido).
 */
export function isValidGtin(code: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false
  const digits = [...code].map(Number)
  const check = digits.pop() as number
  const sum = digits.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === check
}

/** Custo do kit pela soma dos componentes. `null` se algum componente não tem custo. */
export function kitCost(components: ComponentDraft[]): number | null {
  let total = 0
  for (const c of components) {
    if (c.costPrice == null) return null
    total += c.costPrice * c.quantity
  }
  return components.length > 0 ? total : null
}

export function describeAttributes(attributes: VariantAttribute[]): string {
  return attributes.map((a) => a.value).join(' / ')
}

/** Tabela de origem da mercadoria da SEFAZ (textos resumidos). */
export const ORIGINS: Array<{ value: string; label: string }> = [
  { value: '0', label: '0 - Nacional' },
  { value: '1', label: '1 - Estrangeira, importação direta' },
  { value: '2', label: '2 - Estrangeira, comprada no Brasil' },
  { value: '3', label: '3 - Nacional, importação acima de 40% e até 70%' },
  { value: '4', label: '4 - Nacional, processo produtivo básico (PPB)' },
  { value: '5', label: '5 - Nacional, importação de até 40%' },
  { value: '6', label: '6 - Estrangeira, importação direta, sem similar nacional' },
  { value: '7', label: '7 - Estrangeira, comprada no Brasil, sem similar nacional' },
  { value: '8', label: '8 - Nacional, importação acima de 70%' },
]

/** Situação do ICMS no Simples Nacional. */
export const CSOSN_LABELS = {
  '101': '101 - Tributada com permissão de crédito',
  '102': '102 - Tributada sem permissão de crédito',
  '103': '103 - Isenção do ICMS para faixa de receita bruta',
  '201': '201 - Com permissão de crédito e com ICMS por substituição',
  '202': '202 - Sem permissão de crédito e com ICMS por substituição',
  '203': '203 - Isenção para faixa de receita e com ICMS por substituição',
  '300': '300 - Imune',
  '400': '400 - Não tributada',
  '500': '500 - ICMS cobrado antes por substituição ou antecipação',
  '900': '900 - Outros',
} as const
export type Csosn = keyof typeof CSOSN_LABELS

/**
 * Sugestão para a venda comum de mercadoria no Simples: a tela oferece para
 * preencher, nada é aplicado sozinho. Confirme com o contador.
 */
export const SUGGESTED_ITEM_TAX = {
  cfopInState: '5102',
  cfopOutOfState: '6102',
  csosn: '102',
} as const

/** Sugestão para revenda de produto com ICMS já retido por substituição (ST). */
export const SUGGESTED_ST_ITEM_TAX = {
  cfopInState: '5405',
  cfopOutOfState: '6404',
  csosn: '500',
} as const

/** CFOPs de venda mais usados, oferecidos como opções no campo (qualquer outro vale). */
export const SALE_CFOPS: ReadonlyArray<{ code: string; label: string }> = [
  { code: '5101', label: 'Venda de produção própria' },
  { code: '5102', label: 'Venda de mercadoria de terceiros (revenda)' },
  { code: '5403', label: 'Venda com ST, como substituto' },
  { code: '5405', label: 'Venda com ST já retido (substituído)' },
  { code: '6101', label: 'Venda de produção própria' },
  { code: '6102', label: 'Venda de mercadoria de terceiros (revenda)' },
  { code: '6107', label: 'Venda de produção própria a não contribuinte' },
  { code: '6108', label: 'Venda de mercadoria de terceiros a não contribuinte' },
  { code: '6403', label: 'Venda com ST, como substituto' },
  { code: '6404', label: 'Venda com ST já retido (substituído)' },
]

/** CFOPs de venda do mesmo estado (5...) ou de outro estado (6...). */
export function saleCfops(scope: 'in_state' | 'out_of_state') {
  const prefix = scope === 'in_state' ? '5' : '6'
  return SALE_CFOPS.filter((c) => c.code.startsWith(prefix))
}

/**
 * IBS/CBS (reforma tributária): obrigatório na NF-e do Simples a partir desta
 * data; até lá a falta é só aviso na prévia da nota.
 */
export const IBS_CBS_REQUIRED_FROM = '01/01/2027'

/** Mesma regra do backend (`ibsCbsRequired` em libs/contracts): horário de Brasília. */
export function ibsCbsRequired(now: Date = new Date()): boolean {
  return now.getTime() >= Date.parse('2027-01-01T00:00:00-03:00')
}

/** Campos sem os quais o produto não sai na nota (os da pendência na tela Nota fiscal). */
export const FISCAL_REQUIRED_LABELS = {
  ncm: 'NCM',
  origin: 'Origem da mercadoria',
  cfopInState: 'CFOP para o mesmo estado',
  cfopOutOfState: 'CFOP para outro estado',
  csosn: 'CSOSN',
  ibsCbsCst: 'CST do IBS/CBS',
  ibsCbsClassTrib: 'Classificação tributária (cClassTrib)',
} as const
export type FiscalRequiredField = keyof typeof FISCAL_REQUIRED_LABELS

/** Grupos que o padrão fiscal da empresa completa quando ficam em branco. */
export const FISCAL_DEFAULT_GROUPS: FiscalRequiredField[][] = [
  ['cfopInState', 'cfopOutOfState', 'csosn'],
  ['ibsCbsCst', 'ibsCbsClassTrib'],
]

/**
 * O que falta preencher para emitir a nota, na ordem da tela. Igual ao filtro
 * `fiscal=pending` do catálogo: grupo (CFOP/CSOSN ou IBS/CBS) todo em branco
 * usa o padrão da empresa; pela metade, falta o resto. IBS/CBS só conta a
 * partir de 01/01/2027.
 */
export function missingFiscalFields(
  values: Pick<ProductFormValues, FiscalRequiredField>,
  now: Date = new Date(),
): FiscalRequiredField[] {
  const empty = (field: FiscalRequiredField) => !(values[field] ?? '').trim()
  const fields = Object.keys(FISCAL_REQUIRED_LABELS) as FiscalRequiredField[]
  return fields.filter((field) => {
    if ((field === 'ibsCbsCst' || field === 'ibsCbsClassTrib') && !ibsCbsRequired(now)) {
      return false
    }
    const group = FISCAL_DEFAULT_GROUPS.find((g) => g.includes(field))
    if (group?.every(empty)) return false
    return empty(field)
  })
}

/** Venda comum com tributação integral. Confirme com o contador. */
export const SUGGESTED_IBS_CBS = { cst: '000', classTrib: '000001' } as const

/**
 * Produto novo com dados vindos de fora (ex.: item da nota do fornecedor em
 * Compras): nome, SKU, código de barras, NCM, CEST, origem e custo em
 * centavos pela URL. O que não for válido fica em branco para preencher.
 */
export function prefilledFormValues(params: URLSearchParams): ProductFormValues {
  const values = emptyFormValues()
  const get = (key: string) => params.get(key)?.trim() ?? ''
  const name = get('nome')
  if (!name) return values
  values.name = name.slice(0, 120)
  const ncm = onlyDigits(get('ncm'))
  if (/^\d{8}$/.test(ncm)) values.ncm = formatNcm(ncm)
  const cest = onlyDigits(get('cest'))
  if (/^\d{7}$/.test(cest)) values.cest = cest
  const origin = get('origem')
  if (/^[0-8]$/.test(origin)) values.origin = origin
  const variant = values.variants[0]
  if (variant) {
    const sku = get('sku')
    if (sku.length <= 60 && SKU_PATTERN.test(sku)) variant.sku = sku
    const ean = get('ean')
    if (isValidGtin(ean)) variant.barcode = ean
    const cost = Number(get('custo'))
    if (Number.isInteger(cost) && cost > 0) variant.costPrice = centsToInput(cost)
  }
  return values
}
