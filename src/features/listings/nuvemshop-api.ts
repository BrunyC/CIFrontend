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

  /** Publica o produto na loja ou atualiza o que já está lá (nome, preços, fotos, estoque). */
  publish: (productId: string, storeId: string) =>
    api<NuvemshopProductPublication>(`${path(productId, storeId)}/publish`, { method: 'POST' }),

  /** Apaga o produto da loja. */
  remove: (productId: string, storeId: string) =>
    api<void>(path(productId, storeId), { method: 'DELETE' }),
}
