import { api } from '@/lib/api'

export type ProductKind = 'standard' | 'kit'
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
  updatedAt: string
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
}

export interface ProductDetail {
  id: string
  name: string
  description: string | null
  brand: string | null
  kind: ProductKind
  status: CatalogStatus
  variationAttributes: string[]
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
}

export interface VariantInput {
  id?: string
  sku: string
  attributes: VariantAttribute[]
  barcode: string | null
  costPrice: number | null
  price: number | null
  components: Array<{ variantId: string; quantity: number }>
}

export interface ProductInput {
  name: string
  brand: string | null
  description: string | null
  variationAttributes: string[]
  variants: VariantInput[]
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

  archive: (id: string) =>
    api<ProductDetail>(`/catalog/products/${encodeURIComponent(id)}/archive`, { method: 'POST' }),

  unarchive: (id: string) =>
    api<ProductDetail>(`/catalog/products/${encodeURIComponent(id)}/unarchive`, {
      method: 'POST',
    }),

  searchVariants: (search: string, signal?: AbortSignal) =>
    api<VariantOption[]>(`/catalog/variants${queryString({ search })}`, { signal }),
}
