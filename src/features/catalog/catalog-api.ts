import { api } from '@/lib/api'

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

export interface ListProductsParams {
  search?: string
  status?: CatalogStatus
  kind?: ProductKind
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
}
