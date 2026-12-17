import { api } from '@/lib/api'

/** Produto publicado numa loja da Nuvemshop. */
export interface NuvemshopListing {
  nuvemshopProductId: number | null
  /** Página do produto na loja. */
  url: string | null
  syncedAt: string | null
  /** O produto mudou no catálogo depois da última publicação. */
  outdated: boolean
  /** Publicação em andamento. */
  publishing: boolean
  /** Visível na loja (oculto: a página existe, mas o comprador não vê). */
  visible: boolean
  error: { message: string; at: string } | null
  variants: Array<{
    sku: string
    stock: number | null
    stockSyncedAt: string | null
    stockError: string | null
  }>
}

export interface NuvemshopStorePublication {
  storeId: string
  storeName: string
  storeUrl: string | null
  /** Loja desconectada: o produto pode continuar lá, mas não é atualizado. */
  connected: boolean
  listing: NuvemshopListing | null
}

export interface NuvemshopProductPublication {
  productId: string
  /** O que impede publicar (vazio = pronto). */
  blockers: string[]
  stores: NuvemshopStorePublication[]
}

export type NuvemshopPublicationStatus =
  'not_published' | 'publishing' | 'error' | 'outdated' | 'published'

/** Situação do produto numa loja, na ordem em que importa ao vendedor. */
export function publicationStatus(listing: NuvemshopListing | null): NuvemshopPublicationStatus {
  if (!listing) return 'not_published'
  if (listing.publishing) return 'publishing'
  if (listing.error) return 'error'
  if (listing.nuvemshopProductId === null) return 'not_published'
  return listing.outdated ? 'outdated' : 'published'
}

const path = (productId: string, storeId?: string) =>
  `/nuvemshop/products/${encodeURIComponent(productId)}` +
  (storeId ? `/stores/${encodeURIComponent(storeId)}` : '')

export const nuvemshopKeys = {
  product: (productId: string) => ['nuvemshop', 'product', productId] as const,
}

export const nuvemshopApi = {
  product: (productId: string, signal?: AbortSignal) =>
    api<NuvemshopProductPublication>(path(productId), { signal }),

  /**
   * Publica o produto na loja ou atualiza o que já está lá (nome, preços, fotos, estoque).
   * `visible: false` cria oculto; sem ele, atualizar mantém a visibilidade da loja.
   */
  publish: (productId: string, storeId: string, options: { visible?: boolean } = {}) =>
    api<NuvemshopProductPublication>(`${path(productId, storeId)}/publish`, {
      method: 'POST',
      body: options,
    }),

  /** Mostra ou oculta na loja o produto já publicado. */
  setVisibility: (productId: string, storeId: string, visible: boolean) =>
    api<NuvemshopProductPublication>(`${path(productId, storeId)}/visibility`, {
      method: 'POST',
      body: { visible },
    }),

  /** Apaga o produto da loja. */
  remove: (productId: string, storeId: string) =>
    api<void>(path(productId, storeId), { method: 'DELETE' }),
}

/** Situações da lista de anúncios ("na fila" junta o que espera e o que está sendo enviado). */
export type NuvemshopListingStatusFilter = 'queued' | 'error' | 'outdated' | 'published'

export type NuvemshopListingStatus = NuvemshopListingStatusFilter | 'publishing'

/** Produto publicado numa loja, como a aba Anúncios mostra. */
export interface NuvemshopListingRow {
  productId: string
  storeId: string
  storeName: string
  /** null = produto apagado do catálogo. */
  productName: string | null
  imageUrl: string | null
  skus: string[]
  /** Faixa de preço enviada à loja (centavos). */
  priceMin: number | null
  priceMax: number | null
  /** Soma do último estoque enviado. */
  stock: number | null
  /** Variantes cujo estoque a loja recusou. */
  stockErrors: number
  status: NuvemshopListingStatus
  /** Visível na loja. */
  visible: boolean
  queued: 'publish' | 'remove' | null
  url: string | null
  syncedAt: string | null
  error: string | null
}

export interface NuvemshopListingsPage {
  items: NuvemshopListingRow[]
  total: number
  page: number
  pageSize: number
  counts: Record<NuvemshopListingStatusFilter | 'all', number>
  /** Lojas do filtro: conectadas e as que ainda têm produtos publicados. */
  stores: Array<{ storeId: string; name: string; connected: boolean }>
}

export interface NuvemshopListingsQuery {
  storeId?: string
  status?: NuvemshopListingStatusFilter
  search?: string
  page?: number
  pageSize?: number
}

function listingsQueryString(query: NuvemshopListingsQuery): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

export const nuvemshopListingKeys = {
  all: ['nuvemshop', 'listings'] as const,
  list: (query: NuvemshopListingsQuery) => [...nuvemshopListingKeys.all, query] as const,
}

export const nuvemshopListingsApi = {
  list: (query: NuvemshopListingsQuery, signal?: AbortSignal) =>
    api<NuvemshopListingsPage>(`/nuvemshop/listings${listingsQueryString(query)}`, { signal }),

  /**
   * Publica (ou atualiza, se já estão na loja) em segundo plano. `visible: false` cria
   * ocultos os que ainda não estão na loja.
   */
  bulkPublish: (storeId: string, productIds: string[], options: { visible?: boolean } = {}) =>
    api<{ queued: number }>('/nuvemshop/listings/bulk-publish', {
      method: 'POST',
      body: { storeId, productIds, ...options },
    }),

  /** Remove da loja em segundo plano. */
  bulkRemove: (storeId: string, productIds: string[]) =>
    api<{ queued: number }>('/nuvemshop/listings/bulk-remove', {
      method: 'POST',
      body: { storeId, productIds },
    }),
}
