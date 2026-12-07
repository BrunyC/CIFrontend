import { api } from '@/lib/api'

export type ListingType = 'gold_special' | 'gold_pro'

/**
 * Situação do anúncio no canal. Hoje só existem rascunhos (ainda não estão no
 * canal); publicado, pausado e encerrado chegam com a publicação.
 */
export type ListingStatus = 'draft' | 'active' | 'paused' | 'closed'

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  draft: 'Rascunho',
  active: 'Publicado',
  paused: 'Pausado',
  closed: 'Encerrado',
}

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
  status: ListingStatus
  /** Nome da família no ML: o ML gera o título de cada variação a partir dele. */
  title: string
  categoryId: string | null
  categoryName: string | null
  listingType: ListingType
  listingTypeName: string
  /** Centavos. Com variações: o menor preço entre elas. */
  price: number | null
  freeShipping: boolean
  updatedAt: string
}

/** Variação do produto e o preço dela no anúncio (no ML cada variação vira um item). */
export interface VariantPrice {
  id: string
  sku: string
  /** "Azul / M". */
  label: string
  /** Centavos; null = sem preço. */
  price: number | null
}

export interface VariationPriceInput {
  variantId: string
  /** Centavos. */
  price: number
}

/** Linha da lista de anúncios. */
export interface ListingRow extends ListingSummary {
  productName: string | null
  imageUrl: string | null
  sku: string | null
  /** Situação verificada agora; null se o catálogo ou o ML não responderam. */
  readiness: Readiness | null
  /** Última situação conhecida. */
  ready: boolean
  blockerCount: number
  attributes: ListingAttributeValue[]
  variationMapping: VariationMapping[]
  /** Vazio se o produto não tem variações. */
  variants: VariantPrice[]
  /** O que mudou no produto desde a última cópia para o rascunho. */
  productChanges: ProductChange[]
  version: number
}

/** Alteração do produto ainda não levada ao rascunho ("Atualizar rascunho"). */
export interface ProductChange {
  field: 'name' | 'brand' | 'model' | 'price' | 'variants' | 'variation_attributes'
  /** Ex.: "Preço de 110V: R$ 159,90 → R$ 179,90". */
  message: string
}

export interface SyncFromProductResult {
  updated: number
  unchanged: number
}

export type ListingSituation = 'ready' | 'pending'

export interface ListingsQuery {
  productId?: string
  search?: string
  categoryId?: string
  situation?: ListingSituation
  bulkJobId?: string
  page?: number
  pageSize?: number
}

export interface ListingsPage {
  items: ListingRow[]
  total: number
  page: number
  pageSize: number
  counts: { all: number; ready: number; pending: number }
  categories: Array<{ id: string; name: string; count: number }>
}

export type BulkItemStatus = 'pending' | 'created' | 'skipped' | 'failed'

export interface BulkJob {
  id: string
  finished: boolean
  total: number
  created: number
  skipped: number
  failed: number
  pending: number
  /** Rascunhos do lote prontos para publicar. */
  ready: number
  /** Rascunhos do lote com campos a completar. */
  incomplete: number
  items: Array<{
    productId: string
    status: BulkItemStatus
    listingId: string | null
    title: string | null
    message: string | null
  }>
  createdAt: string
}

export interface BulkUpdateInput {
  ids: string[]
  listingType?: ListingType
  freeShipping?: boolean
  categoryId?: string
}

export interface BulkUpdateResult {
  updated: number
  failed: Array<{ id: string; title: string | null; message: string }>
}

/** Alterações de um rascunho na grade (só o que mudou). */
export interface GridItemInput {
  id: string
  version: number
  /** Só os alterados; sem valor apaga o atributo. */
  attributes: ListingAttributeValue[]
  title?: string
  /** Centavos, anúncio sem variações. */
  price?: number
  /** Só as variações alteradas. */
  variationPrices?: VariationPriceInput[]
}

export interface BulkEditResult {
  updated: Array<{
    id: string
    version: number
    title: string
    price: number | null
    variationPrices: VariationPriceInput[]
    attributes: ListingAttributeValue[]
    readiness: Readiness
  }>
  failed: Array<{ id: string; title: string | null; message: string }>
}

/** Máximo de rascunhos salvos de uma vez pela grade. */
export const MAX_GRID_ITEMS = 100

/** Maior lote aceito pelo servidor. */
export const MAX_BULK = 500

export interface ListingView extends ListingSummary {
  categoryPath: string[]
  attributes: ListingAttributeValue[]
  variationMapping: VariationMapping[]
  variants: VariantPrice[]
  productChanges: ProductChange[]
  version: number
  category: CategoryView | null
  readiness: Readiness
}

export interface UpdateListingInput {
  version: number
  title: string
  categoryId: string | null
  listingType: ListingType
  /** Anúncio sem variações. */
  price: number | null
  /** Anúncio com variações: o preço de cada uma. */
  variationPrices?: VariationPriceInput[]
  freeShipping: boolean
  attributes: ListingAttributeValue[]
  variationMapping: VariationMapping[]
}

/** Chaves de cache do React Query. */
export const listingKeys = {
  /** Todas as listas (invalidar depois de criar/alterar em lote). */
  lists: () => ['meli-listings'] as const,
  list: (query: ListingsQuery) => ['meli-listings', 'list', query] as const,
  byProduct: (productId: string) => ['meli-listings', 'product', productId] as const,
  detail: (id: string) => ['meli-listing', id] as const,
  category: (id: string) => ['meli-category', id] as const,
  bulkJob: (id: string) => ['meli-listing-bulk', id] as const,
}

const enc = encodeURIComponent

function toQueryString(query: ListingsQuery): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

export const listingsApi = {
  list: (query: ListingsQuery, signal?: AbortSignal) =>
    api<ListingsPage>(`/mercadolivre/listings${toQueryString(query)}`, { signal }),

  bulkCreate: (productIds: string[]) =>
    api<BulkJob>('/mercadolivre/listings/bulk-create', {
      method: 'POST',
      body: { productIds },
    }),

  bulkJob: (id: string, signal?: AbortSignal) =>
    api<BulkJob>(`/mercadolivre/listings/bulk-create/${enc(id)}`, { signal }),

  bulkUpdate: (input: BulkUpdateInput) =>
    api<BulkUpdateResult>('/mercadolivre/listings/bulk-update', { method: 'POST', body: input }),

  bulkEdit: (items: GridItemInput[]) =>
    api<BulkEditResult>('/mercadolivre/listings/bulk-edit', {
      method: 'POST',
      body: { items },
    }),

  get: (id: string, signal?: AbortSignal) =>
    api<ListingView>(`/mercadolivre/listings/${enc(id)}`, { signal }),

  create: (productId: string) =>
    api<ListingView>('/mercadolivre/listings', { method: 'POST', body: { productId } }),

  update: (id: string, input: UpdateListingInput) =>
    api<ListingView>(`/mercadolivre/listings/${enc(id)}`, { method: 'PUT', body: input }),

  /** "Atualizar rascunho": leva aos rascunhos do produto o que mudou nele. */
  syncFromProduct: (productId: string) =>
    api<SyncFromProductResult>('/mercadolivre/listings/sync-from-product', {
      method: 'POST',
      body: { productId },
    }),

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
