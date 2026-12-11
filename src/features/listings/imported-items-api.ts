import { api } from '@/lib/api'

export type ImportedLinkState = 'linked' | 'no_sku' | 'sku_not_found' | 'variations'

export interface ImportedItemLink {
  variantId: string
  productId: string
  productName: string
  label: string
}

/** Variação de um anúncio no formato antigo (cor, tamanho...). */
export interface ImportedVariation {
  mlVariationId: string
  /** Combinação, ex.: "Azul / M". */
  label: string
  sku: string | null
  mlQuantity: number | null
  link: ImportedItemLink | null
  /** Disponível na plataforma (só vinculadas). */
  available: number | null
  stockQuantity: number | null
  stockError: string | null
}

export interface ImportedItem {
  id: string
  mlUserId: string
  mlItemId: string
  title: string
  permalink: string | null
  thumbnail: string | null
  /** Situação no ML (active, paused, closed...). */
  status: string
  /** Centavos. */
  price: number | null
  /** Quantidade que o ML mostra. */
  mlQuantity: number | null
  sku: string | null
  variationCount: number
  fulfillment: boolean
  linkState: ImportedLinkState
  link: ImportedItemLink | null
  /** Disponível na plataforma (só vinculados; com variações, a soma delas). */
  available: number | null
  stockSync: boolean
  stockQuantity: number | null
  stockSyncedAt: string | null
  stockError: string | null
  /** Dá para ligar a sincronização de estoque. */
  stockSyncable: boolean
  /** Variações (formato antigo); vazio no anúncio simples. */
  variations: ImportedVariation[]
}

export interface ImportStatus {
  mlUserId: string
  status: 'running' | 'done' | 'failed'
  startedAt: string
  finishedAt: string | null
  read: number
  /** Já publicados pela plataforma (ficam de fora). */
  skipped: number
  counts: Record<ImportedLinkState, number>
  error: string | null
}

export interface ImportedItemsPage {
  items: ImportedItem[]
  total: number
  page: number
  pageSize: number
  counts: Record<ImportedLinkState | 'all', number>
  imports: ImportStatus[]
}

export interface ImportedItemsQuery {
  state?: ImportedLinkState
  search?: string
  page?: number
  pageSize?: number
}

export interface StockSyncToggleResult {
  changed: number
  skipped: number
  sync: { updated: number; unchanged: number; failed: number } | null
}

export interface ProductFromItemInput {
  id: string
  /** Nome do produto (padrão: título do anúncio). */
  name?: string
  /** SKU para anúncio sem SKU no ML. */
  sku?: string
}

/**
 * - create: o produto será criado (prévia) / created: foi criado.
 * - link: o SKU informado já é de um produto: só vincula / linked: vinculou.
 * - error: não dá (ou não deu) para cadastrar.
 */
export type ProductFromItemStatus = 'create' | 'created' | 'link' | 'linked' | 'error'

export interface ProductFromItemResult {
  id: string
  mlItemId: string
  title: string
  name: string
  sku: string | null
  status: ProductFromItemStatus
  message: string | null
  images: number
  /** O SKU é (ou foi) gravado no anúncio do ML. */
  writesMlSku: boolean
  /** Quantidade lançada como entrada no estoque. */
  stockEntry: number | null
  /** Variações do produto (0 = produto simples). */
  variants: number
}

export interface ProductsFromItemsReport {
  dryRun: boolean
  items: ProductFromItemResult[]
  imageImportId: string | null
  stockError: string | null
}

export const importedKeys = {
  all: ['meli-imported'] as const,
  list: (q: ImportedItemsQuery) => ['meli-imported', 'list', q] as const,
}

export const importedApi = {
  list: (q: ImportedItemsQuery, signal?: AbortSignal) => {
    const params = new URLSearchParams()
    for (const [k, v] of Object.entries(q)) {
      if (v !== undefined && v !== '') params.set(k, String(v))
    }
    const qs = params.toString()
    return api<ImportedItemsPage>(`/mercadolivre/imported-items${qs ? `?${qs}` : ''}`, {
      signal,
    })
  },
  start: (mlUserId: string) =>
    api<ImportStatus>('/mercadolivre/imported-items/import', {
      method: 'POST',
      body: { mlUserId },
    }),
  relink: () => api<{ changed: number }>('/mercadolivre/imported-items/relink', { method: 'POST' }),
  stockSync: (ids: string[], enabled: boolean) =>
    api<StockSyncToggleResult>('/mercadolivre/imported-items/stock-sync', {
      method: 'POST',
      body: { ids, enabled },
    }),
  previewProducts: (items: ProductFromItemInput[]) =>
    api<ProductsFromItemsReport>('/mercadolivre/imported-items/products/preview', {
      method: 'POST',
      body: { items },
    }),
  createProducts: (items: ProductFromItemInput[], initialStock: boolean) =>
    api<ProductsFromItemsReport>('/mercadolivre/imported-items/products', {
      method: 'POST',
      body: { items, initialStock },
    }),
}
