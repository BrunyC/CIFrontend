import { api } from '@/lib/api'
import type { Csosn } from './product-form'

export type ProductKind = 'standard' | 'kit'
export type ProductCondition = 'new' | 'used' | 'refurbished'
export type WarrantyType = 'none' | 'seller' | 'factory'
export type WarrantyUnit = 'days' | 'months' | 'years'

export interface Warranty {
  type: WarrantyType
  duration: number | null
  unit: WarrantyUnit | null
}

/** Embalagem pronta para envio (gramas e centímetros). */
export interface PackageDimensions {
  weightGrams: number
  lengthCm: number
  widthCm: number
  heightCm: number
}
/** Origem da mercadoria na NF-e: código de 0 a 8 (tabela da SEFAZ). */
export type FiscalOrigin = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

/** Dados fiscais do produto (só dígitos). A emissão da nota exige NCM e origem. */
export interface ProductFiscal {
  ncm: string | null
  origin: FiscalOrigin | null
  cest: string | null
  /** CFOP da venda no mesmo estado (5xxx). NCM, origem, CFOP e CSOSN são obrigatórios para emitir. */
  cfopInState: string | null
  /** CFOP da venda para outro estado (6xxx). */
  cfopOutOfState: string | null
  csosn: Csosn | null
  /** CST do IBS/CBS (3 dígitos): obrigatório na nota a partir de 01/01/2027. */
  ibsCbsCst: string | null
  /** Classificação tributária (cClassTrib, 6 dígitos que começam pelo CST). */
  ibsCbsClassTrib: string | null
}
/** NCM da tabela oficial (Siscomex), com a descrição completa. */
export interface NcmOption {
  /** 8 dígitos. */
  code: string
  description: string
}

/** Item do Convênio ICMS 142/2018 sugerido para um NCM. */
export interface CestOption {
  /** 7 dígitos. */
  cest: string
  description: string
  segment: string
}

export interface NcmDetail extends NcmOption {
  cests: CestOption[]
}

/** Classificação tributária do IBS/CBS (tabela da Receita Federal), das que valem na NF-e. */
export interface ClassTribOption {
  /** 6 dígitos; os 3 primeiros são o CST. */
  code: string
  cst: string
  description: string
  /** Ex.: "Tributação integral", "Alíquota zero". */
  treatment: string
  /** Redução da alíquota da CBS e do IBS, em %. */
  reductionCbs: number
  reductionIbs: number
}
export type CatalogStatus = 'active' | 'archived'

export interface VariantAttribute {
  name: string
  value: string
}

export interface ProductSummary {
  id: string
  name: string
  brand: string | null
  kind: ProductKind
  status: CatalogStatus
  variantCount: number
  skus: string[]
  /** Centavos. */
  priceMin: number | null
  priceMax: number | null
  /** Foto principal (miniatura). */
  imageUrl: string | null
  updatedAt: string
}

export interface ImageView {
  key: string
  url: string
  width: number | null
  height: number | null
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface ComponentView {
  variantId: string
  quantity: number
  productId: string | null
  productName: string | null
  sku: string | null
  attributes: VariantAttribute[]
  status: CatalogStatus | null
  costPrice: number | null
  imageUrl: string | null
}

export interface VariantView {
  id: string
  sku: string
  status: CatalogStatus
  attributes: VariantAttribute[]
  barcode: string | null
  costPrice: number | null
  price: number | null
  components: ComponentView[]
  /** Fotos da variação (chaves de imagens da galeria do produto). */
  imageKeys: string[]
}

export interface ProductDetail {
  id: string
  name: string
  description: string | null
  brand: string | null
  model: string | null
  condition: ProductCondition
  warranty: Warranty
  package: PackageDimensions | null
  fiscal: ProductFiscal
  kind: ProductKind
  status: CatalogStatus
  variationAttributes: string[]
  images: ImageView[]
  variants: VariantView[]
  version: number
  createdAt: string
  updatedAt: string
}

export interface VariantOption {
  variantId: string
  productId: string
  productName: string
  sku: string
  attributes: VariantAttribute[]
  costPrice: number | null
  imageUrl: string | null
}

export interface VariantInput {
  id?: string
  sku: string
  attributes: VariantAttribute[]
  barcode: string | null
  costPrice: number | null
  price: number | null
  components: Array<{ variantId: string; quantity: number }>
  imageKeys: string[]
}

export interface ProductInput {
  name: string
  brand: string | null
  description: string | null
  model: string | null
  condition: ProductCondition
  warranty: Warranty
  package: PackageDimensions | null
  fiscal: ProductFiscal
  variationAttributes: string[]
  images: Array<{ key: string; width: number | null; height: number | null }>
  variants: VariantInput[]
}

export interface UploadTicket {
  key: string
  url: string
  upload: { url: string; fields: Record<string, string> }
}

/** Uma linha da planilha (texto cru, como está no CSV). */
export interface ImportRow {
  line: number
  produto?: string
  marca?: string
  descricao?: string
  sku?: string
  atributo1?: string
  valor1?: string
  atributo2?: string
  valor2?: string
  atributo3?: string
  valor3?: string
  codigo_barras?: string
  custo?: string
  preco?: string
  /** Links das fotos separados por "|". */
  imagens?: string
  modelo?: string
  condicao?: string
  garantia?: string
  tipo_garantia?: string
  peso_kg?: string
  comprimento_cm?: string
  largura_cm?: string
  altura_cm?: string
  ncm?: string
  origem?: string
  cest?: string
  cfop_estado?: string
  cfop_fora_estado?: string
  csosn?: string
  cst_ibs_cbs?: string
  cclasstrib?: string
}

export type ImportRowStatus = 'create' | 'created' | 'update' | 'updated' | 'skipped' | 'error'

export interface ImportRowResult {
  line: number
  product: string
  sku: string
  status: ImportRowStatus
  message?: string
  /** Quantidade de fotos (links) desta linha. */
  images?: number
}

export interface BulkStatusResult {
  updated: number
  failed: Array<{ id: string; name: string | null; message: string }>
}

export interface ImportReport {
  dryRun: boolean
  /** A importação atualiza os produtos dos SKUs já cadastrados. */
  updateExisting: boolean
  summary: {
    /** Produtos novos. */
    products: number
    /** SKUs novos (inclusive em produtos atualizados). */
    variants: number
    /** Produtos existentes atualizados. */
    updatedProducts: number
    /** SKUs existentes atualizados. */
    updatedVariants: number
    skipped: number
    errors: number
    images: number
  }
  /** Presente quando há fotos sendo baixadas em segundo plano. */
  imageImportId?: string
  /** Ids dos produtos criados e atualizados (só na importação). */
  productIds?: string[]
  rows: ImportRowResult[]
}

export interface ImageImportStatus {
  finished: boolean
  total: number
  done: number
  failed: number
  pending: number
  failures: Array<{ product: string; lines: number[]; url: string; error: string }>
}

/** Ordenação da lista ("-" = decrescente). */
export type ProductSort =
  'name' | '-name' | 'sku' | '-sku' | 'price' | '-price' | 'updatedAt' | '-updatedAt'

export interface ListProductsParams {
  search?: string
  status?: CatalogStatus
  kind?: ProductKind
  /** with = só com variações; without = só produtos simples. */
  variations?: 'with' | 'without'
  /** pending = falta NCM, origem, CFOP ou CSOSN (não sai na nota fiscal). */
  fiscal?: 'pending'
  sort?: ProductSort
  page?: number
  pageSize?: number
}

function queryString(params: object): string {
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') qs.set(key, String(value))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

export const catalogApi = {
  list: (params: ListProductsParams, signal?: AbortSignal) =>
    api<Page<ProductSummary>>(`/catalog/products${queryString(params)}`, { signal }),

  get: (id: string, signal?: AbortSignal) =>
    api<ProductDetail>(`/catalog/products/${encodeURIComponent(id)}`, { signal }),

  create: (input: ProductInput & { kind: ProductKind }) =>
    api<ProductDetail>('/catalog/products', { method: 'POST', body: input }),

  update: (id: string, input: ProductInput & { version: number }) =>
    api<ProductDetail>(`/catalog/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: input,
    }),

  /** Arquiva ou reativa vários produtos; devolve os que não puderam mudar. */
  bulkStatus: (ids: string[], status: CatalogStatus) =>
    api<BulkStatusResult>('/catalog/products/bulk-status', {
      method: 'POST',
      body: { ids, status },
    }),

  archive: (id: string) =>
    api<ProductDetail>(`/catalog/products/${encodeURIComponent(id)}/archive`, { method: 'POST' }),

  unarchive: (id: string) =>
    api<ProductDetail>(`/catalog/products/${encodeURIComponent(id)}/unarchive`, {
      method: 'POST',
    }),

  previewImport: (rows: ImportRow[], updateExisting = false) =>
    api<ImportReport>('/catalog/products/import/preview', {
      method: 'POST',
      body: { rows, updateExisting },
    }),

  importProducts: (rows: ImportRow[], updateExisting = false) =>
    api<ImportReport>('/catalog/products/import', {
      method: 'POST',
      body: { rows, updateExisting },
    }),

  imageImportStatus: (importId: string, signal?: AbortSignal) =>
    api<ImageImportStatus>(`/catalog/products/import/${encodeURIComponent(importId)}/images`, {
      signal,
    }),

  /** Grava só a embalagem de vários produtos (grade de anúncios). */
  bulkPackage: (items: Array<{ id: string; package: PackageDimensions }>) =>
    api<BulkStatusResult>('/catalog/products/bulk-package', { method: 'POST', body: { items } }),

  /** Acrescenta fotos já enviadas ao armazenamento no fim da galeria. */
  addImages: (
    id: string,
    images: Array<{ key: string; width: number | null; height: number | null }>,
  ) =>
    api<ProductDetail>(`/catalog/products/${encodeURIComponent(id)}/images`, {
      method: 'POST',
      body: { images },
    }),

  /** Autoriza o envio de uma imagem direto ao armazenamento. */
  createUpload: (contentType: string) =>
    api<UploadTicket>('/catalog/media/uploads', { method: 'POST', body: { contentType } }),

  searchVariants: (search: string, signal?: AbortSignal) =>
    api<VariantOption[]>(`/catalog/variants${queryString({ search })}`, { signal }),

  /** NCMs por código (inclusive parcial) ou palavras da descrição. */
  /** NCMs prováveis pelo nome do produto (até 5). */
  suggestNcm: (name: string, signal?: AbortSignal) =>
    api<NcmOption[]>(`/catalog/fiscal/ncm-suggestions${queryString({ name })}`, { signal }),
  searchNcm: (search: string, signal?: AbortSignal) =>
    api<NcmOption[]>(`/catalog/fiscal/ncm${queryString({ search })}`, { signal }),

  /** Descrição do NCM (8 dígitos) e os CESTs sugeridos. */
  getNcm: (code: string, signal?: AbortSignal) =>
    api<NcmDetail>(`/catalog/fiscal/ncm/${code}`, { signal }),

  /** Todas as classificações do IBS/CBS que valem na NF-e. */
  classTribs: (signal?: AbortSignal) =>
    api<ClassTribOption[]>('/catalog/fiscal/class-trib', { signal }),
}
