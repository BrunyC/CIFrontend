import { api } from '@/lib/api'

export type ListingType = 'gold_special' | 'gold_pro'

export interface ListingAttributeValue {
  id: string
  valueId: string | null
  valueName: string | null
}

export interface VariationMapping {
  /** Atributo de variação do produto (ex.: "Cor"). */
  name: string
  /** Atributo do Mercado Livre (ex.: "COLOR"). */
  attributeId: string
}

export interface CategoryAttribute {
  id: string
  name: string
  /** string | list | boolean | number | number_unit */
  valueType: string
  required: boolean
  allowVariations: boolean
  values: Array<{ id: string; name: string }>
  allowedUnits: string[]
  defaultUnit: string | null
  maxLength: number | null
  hint: string | null
  group: string | null
}

export interface CategoryView {
  id: string
  name: string
  path: string[]
  maxTitleLength: number
  itemConditions: string[]
  requiresSizeGrid: boolean
  attributes: CategoryAttribute[]
}

export interface CategorySuggestion {
  categoryId: string
  name: string
  path: string[]
  domainName: string
}

export interface ReadinessIssue {
  code: string
  message: string
}

export interface Readiness {
  ready: boolean
  blockers: ReadinessIssue[]
  warnings: ReadinessIssue[]
}

export interface ListingSummary {
  id: string
  productId: string
  status: 'draft'
  title: string
  categoryName: string | null
  listingType: ListingType
  listingTypeName: string
  /** Centavos. */
  price: number | null
  updatedAt: string
}

export interface ListingView extends ListingSummary {
  categoryId: string | null
  categoryPath: string[]
  freeShipping: boolean
  attributes: ListingAttributeValue[]
  variationMapping: VariationMapping[]
  version: number
  category: CategoryView | null
  readiness: Readiness
}

export interface UpdateListingInput {
  version: number
  title: string
  categoryId: string | null
  listingType: ListingType
  price: number | null
  freeShipping: boolean
  attributes: ListingAttributeValue[]
  variationMapping: VariationMapping[]
}

/** Chaves de cache do React Query. */
export const listingKeys = {
  detail: (id: string) => ['meli-listing', id] as const,
  byProduct: (productId: string) => ['meli-listings', productId] as const,
}

const enc = encodeURIComponent

export const listingsApi = {
  list: (productId: string, signal?: AbortSignal) =>
    api<ListingSummary[]>(`/mercadolivre/listings?productId=${enc(productId)}`, { signal }),

  get: (id: string, signal?: AbortSignal) =>
    api<ListingView>(`/mercadolivre/listings/${enc(id)}`, { signal }),

  create: (productId: string) =>
    api<ListingView>('/mercadolivre/listings', { method: 'POST', body: { productId } }),

  update: (id: string, input: UpdateListingInput) =>
    api<ListingView>(`/mercadolivre/listings/${enc(id)}`, { method: 'PUT', body: input }),

  remove: (id: string) => api<void>(`/mercadolivre/listings/${enc(id)}`, { method: 'DELETE' }),

  suggestCategories: (title: string, signal?: AbortSignal) =>
    api<CategorySuggestion[]>(`/mercadolivre/categories/suggest?title=${enc(title)}`, { signal }),

  getCategory: (id: string, signal?: AbortSignal) =>
    api<CategoryView>(`/mercadolivre/categories/${enc(id)}`, { signal }),
}

export const LISTING_TYPES: Array<{ value: ListingType; label: string; description: string }> = [
  {
    value: 'gold_special',
    label: 'Clássico',
    description: 'Tarifa menor. Exposição padrão nas buscas.',
  },
  {
    value: 'gold_pro',
    label: 'Premium',
    description: 'Tarifa maior, com parcelamento sem juros para o comprador e mais exposição.',
  },
]
