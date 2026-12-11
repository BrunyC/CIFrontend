import { api } from '@/lib/api'

export type ListingType = 'gold_special' | 'gold_pro'

/** Situação do anúncio: rascunho (ainda não está no canal) ou a situação no canal. */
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
  /** Conta do ML onde foi publicado (null = nunca publicado). */
  mlUserId: string | null
  /** Itens no ML, um por variação publicada. */
  mlItems: PublishedItem[]
  publishedAt: string | null
  /** Último envio bem-sucedido ao ML (publicação ou "Atualizar no Mercado Livre"). */
  mlSyncedAt: string | null
  /** Última falha ao publicar (null = sem erro pendente). */
  publishError: PublishError | null
}

/** Item criado no ML (no modelo User Products, um por variação). */
export interface PublishedItem {
  variantId: string
  sku: string
  /** Ex.: MLB5668388393. */
  mlItemId: string
  permalink: string | null
  /** Situação no ML: active, paused, under_review, closed... */
  status: string
  /** Último preço enviado ao ML (centavos); null nos itens publicados antes de guardar. */
  price?: number | null
  /** Alteração feita direto no ML, ainda não resolvida. */
  externalChange?: ExternalChange | null
}

/** O que mudou no ML por fora da plataforma (pelo vendedor no site ou pelo próprio ML). */
export interface ExternalChange {
  /** Centavos. */
  price: { sent: number; ml: number } | null
  /** reasons: `sub_status` do ML (ex.: deleted, suspended). */
  status: { before: string; ml: string; reasons: string[] } | null
  at: string
}

export interface PublishError {
  message: string
  /** Motivos dados pelo ML. */
  causes: string[]
  at: string
}

/** Rascunhos, publicados (ativos, pausados ou encerrados) ou todos. */
export type ListingScope = 'draft' | 'published' | 'all'

export function isPublished(listing: Pick<ListingSummary, 'status'>): boolean {
  return listing.status !== 'draft'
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
  /** Publicado com alterações que ainda não estão no ML. */
  mlOutdated: boolean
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

/** Rascunhos prontos ou com pendências; publicados com envio recusado pelo ML. */
export type ListingSituation = 'ready' | 'pending' | 'rejected' | 'changed'

/** Ordenação da lista; "-" na frente = decrescente. */
export type ListingSort =
  | 'title'
  | '-title'
  | 'price'
  | '-price'
  | 'categoryName'
  | '-categoryName'
  | 'publishedAt'
  | '-publishedAt'
  | 'createdAt'
  | '-createdAt'

export interface ListingsQuery {
  /** Padrão no servidor: rascunhos. */
  scope?: ListingScope
  sort?: ListingSort
  listingType?: ListingType
  freeShipping?: boolean
  /** Situação no canal (aba Publicados). */
  status?: 'active' | 'paused' | 'closed'
  /** ISO; publicados a partir de / até. */
  publishedFrom?: string
  publishedTo?: string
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
  /** Rascunhos e publicados (com os filtros de busca e lote). */
  /**
   * Independem da aba. rejected: publicados em uso cujo último envio o ML
   * recusou; changed: publicados alterados direto no ML.
   */
  scopeCounts: { draft: number; published: number; rejected: number; changed: number }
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

export interface BulkCloseResult {
  closed: number
  failed: Array<{ id: string; title: string | null; message: string }>
}

export interface BulkDeleteResult {
  deleted: number
  /** Publicados ou inexistentes: não são excluídos. */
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
  /** Tabela de medidas escolhida (moda). */
  sizeChart: SizeChartRef | null
  variants: VariantPrice[]
  productChanges: ProductChange[]
  /** Publicado com alterações (no anúncio ou no produto) que ainda não estão no ML. */
  mlOutdated: boolean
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

export type MeasureType = 'BODY_MEASURE' | 'CLOTHING_MEASURE'

/** Tabela de medidas ligada ao anúncio (o que o servidor guarda dela). */
export interface SizeChartRef {
  chartId: string
  name: string
  /** Conta do ML dona da tabela: o anúncio é publicado nela. */
  mlUserId: string
  domainId: string
  /** Coluna que identifica o tamanho (ex.: SIZE). */
  mainAttributeId: string
  genderId: string | null
  rows: Array<{ id: string; size: string }>
}

/** Coluna da tabela de medidas, como o ML descreve para o tipo de produto. */
export interface SizeGridField {
  id: string
  label: string
  /** Faixa 'de - até': as duas pontas têm o mesmo label. */
  range: 'from' | 'to' | null
  kind: 'text' | 'list' | 'measure'
  required: boolean
  values: Array<{ id: string; name: string }>
  units: string[]
  defaultUnit: string | null
  /** null = vale para medidas do corpo e da roupa. */
  measureType: MeasureType | null
}

export interface SizeGridSpec {
  domainId: string
  maxRows: number
  chartFields: SizeGridField[]
  rowFields: SizeGridField[]
  mainCandidates: string[]
  measureTypes: MeasureType[]
}

/** Tabela de medidas que já existe na conta do ML. */
export interface SizeChartView {
  id: string
  name: string
  /** SPECIFIC = do vendedor; BRAND/STANDARD = da marca ou do ML. */
  type: string
  measureType: string | null
  mainAttributeId: string
  attributes: Array<{ id: string; value: string }>
  rows: Array<{ id: string; values: Record<string, string> }>
}

export interface SizeChartsOverview {
  mlUserId: string
  gender: { id: string; name: string }
  brand: string
  spec: SizeGridSpec
  measureTypeNames: Record<MeasureType, string>
  charts: SizeChartView[]
  selected: SizeChartRef | null
}

export interface CreateSizeChartInput {
  name: string
  measureType: MeasureType | null
  mainAttributeId: string
  attributes: Record<string, string>
  /** Uma linha por tamanho: id do valor (listas) ou texto ('92' ou '92 cm'). */
  rows: Array<Record<string, string>>
}

/** Anúncio da plataforma que usa uma tabela de medidas. */
export interface SizeChartUsage {
  id: string
  title: string
  status: ListingStatus
}

/** Tabela da conta, com os anúncios que a usam. */
export interface AccountSizeChart extends SizeChartView {
  domainId: string
  /** Criada pelo vendedor nesta conta (as do ML e de marcas não mudam). */
  editable: boolean
  usedBy: SizeChartUsage[]
}

/** Tipo de produto e gênero dos anúncios: a busca do ML lista tabelas assim. */
export interface AccountSizeChartGroup {
  domainId: string
  /** Nome da categoria de um anúncio deste tipo de produto. */
  label: string
  gender: { id: string; name: string }
  /** Marca de um anúncio (sugestão para tabelas novas). */
  brand: string
  /** Há anúncios deste tipo e gênero (false = só tabela usada fora dele). */
  fromListings: boolean
  charts: AccountSizeChart[]
}

export interface AccountSizeCharts {
  mlUserId: string
  measureTypeNames: Record<MeasureType, string>
  groups: AccountSizeChartGroup[]
}

export interface AccountSizeChartDetail {
  mlUserId: string
  chart: AccountSizeChart
  gender: { id: string; name: string } | null
  brand: string | null
  /** Colunas do tipo de produto (null = o ML não informou). */
  spec: SizeGridSpec | null
  measureTypeNames: Record<MeasureType, string>
}

export interface CreateAccountSizeChartInput extends CreateSizeChartInput {
  domainId: string
  genderId: string
  brand: string
}

/** Chaves de cache do React Query. */
export const listingKeys = {
  /** Todas as listas (invalidar depois de criar/alterar em lote). */
  lists: () => ['meli-listings'] as const,
  list: (query: ListingsQuery) => ['meli-listings', 'list', query] as const,
  byProduct: (productId: string) => ['meli-listings', 'product', productId] as const,
  detail: (id: string) => ['meli-listing', id] as const,
  category: (id: string) => ['meli-category', id] as const,
  sizeCharts: (id: string) => ['meli-listing-size-charts', id] as const,
  /** Tabelas de medidas da conta (página própria). */
  accountSizeCharts: (mlUserId: string) => ['meli-size-charts', mlUserId] as const,
  accountSizeChart: (mlUserId: string, chartId: string) =>
    ['meli-size-charts', mlUserId, chartId] as const,
  sizeChartSpec: (mlUserId: string, domainId: string, genderId: string) =>
    ['meli-size-charts', mlUserId, 'spec', domainId, genderId] as const,
  bulkJob: (id: string) => ['meli-listing-bulk', id] as const,
  stockCheck: () => ['meli-stock-check'] as const,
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

/** Situação de um item publicado na conferência do estoque. */
export type StockCheckState = 'ok' | 'divergent' | 'fulfillment' | 'unavailable'

export interface StockCheckItem {
  listingId: string
  title: string
  sku: string
  variantId: string
  mlItemId: string
  permalink: string | null
  mlStatus: string | null
  /** Quantidade que o ML mostra (null = não foi possível ler). */
  mlQuantity: number | null
  /** Disponível na plataforma. */
  available: number
  state: StockCheckState
  /** Motivo da última falha ao enviar o estoque ao ML. */
  stockError: string | null
  stockSyncedAt: string | null
}

export interface StockCheckView {
  checkedAt: string
  summary: Record<StockCheckState, number>
  items: StockCheckItem[]
}

/**
 * Situação da conferência, que roda em segundo plano no servidor:
 * `interrupted` = parou no meio (serviço reiniciado).
 */
export type StockCheckStatus = 'idle' | 'running' | 'done' | 'failed' | 'interrupted'

export interface StockCheckStatusView {
  status: StockCheckStatus
  startedAt: string | null
  finishedAt: string | null
  /** Itens lidos no Mercado Livre e total da conferência atual (ou da última). */
  processed: number
  total: number
  error: string | null
  /** Último resultado completo; continua disponível enquanto outra conferência roda. */
  result: StockCheckView | null
}

export interface BulkStatusResult {
  updated: number
  failed: Array<{ id: string; title: string | null; message: string }>
}

export interface StockSyncResult {
  updated: number
  unchanged: number
  failed: number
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

  /** Exclui vários rascunhos (os produtos não são afetados). */
  bulkDelete: (ids: string[]) =>
    api<BulkDeleteResult>('/mercadolivre/listings/bulk-delete', {
      method: 'POST',
      body: { ids },
    }),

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

  /** Publica no Mercado Livre (um item por variação); continua uma publicação interrompida. */
  publish: (id: string, mlUserId?: string) =>
    api<ListingView>(`/mercadolivre/listings/${enc(id)}/publish`, {
      method: 'POST',
      body: mlUserId ? { mlUserId } : {},
    }),

  /** Remove do Mercado Livre (encerra os itens; o ML não reativa item encerrado). */
  close: (id: string) =>
    api<ListingView>(`/mercadolivre/listings/${enc(id)}/close`, { method: 'POST' }),

  /** Andamento e último resultado da conferência do estoque com o ML. */
  stockCheck: (signal?: AbortSignal) =>
    api<StockCheckStatusView>('/mercadolivre/stock-check', { signal }),

  /** Começa a conferência em segundo plano (ou devolve a que já está rodando). */
  startStockCheck: () => api<StockCheckStatusView>('/mercadolivre/stock-check', { method: 'POST' }),

  /** Reenvia ao ML o disponível atual dos anúncios (corrige divergências). */
  syncStock: (ids: string[]) =>
    api<StockSyncResult>('/mercadolivre/listings/sync-stock', { method: 'POST', body: { ids } }),

  /** Leva ao ML preço, fotos, ficha técnica, garantia e descrição atuais. */
  updatePublished: (id: string) =>
    api<ListingView>(`/mercadolivre/listings/${enc(id)}/ml-update`, { method: 'POST' }),

  pause: (id: string) =>
    api<ListingView>(`/mercadolivre/listings/${enc(id)}/pause`, { method: 'POST' }),

  dismissMlChanges: (id: string) =>
    api<ListingView>(`/mercadolivre/listings/${enc(id)}/dismiss-ml-changes`, { method: 'POST' }),

  activate: (id: string) =>
    api<ListingView>(`/mercadolivre/listings/${enc(id)}/activate`, { method: 'POST' }),

  bulkPause: (ids: string[]) =>
    api<BulkStatusResult>('/mercadolivre/listings/bulk-pause', { method: 'POST', body: { ids } }),

  bulkActivate: (ids: string[]) =>
    api<BulkStatusResult>('/mercadolivre/listings/bulk-activate', {
      method: 'POST',
      body: { ids },
    }),

  bulkClose: (ids: string[]) =>
    api<BulkCloseResult>('/mercadolivre/listings/bulk-close', { method: 'POST', body: { ids } }),

  remove: (id: string) => api<void>(`/mercadolivre/listings/${enc(id)}`, { method: 'DELETE' }),

  /** Colunas que o ML pede para o tipo de produto e as tabelas da conta. */
  sizeCharts: (id: string, signal?: AbortSignal) =>
    api<SizeChartsOverview>(`/mercadolivre/listings/${enc(id)}/size-charts`, { signal }),

  /** Cria a tabela de medidas na conta do ML e já a liga ao anúncio. */
  createSizeChart: (id: string, input: CreateSizeChartInput) =>
    api<ListingView>(`/mercadolivre/listings/${enc(id)}/size-charts`, {
      method: 'POST',
      body: input,
    }),

  /** Liga uma tabela existente ao anúncio (null = desliga). */
  selectSizeChart: (id: string, chartId: string | null) =>
    api<ListingView>(`/mercadolivre/listings/${enc(id)}/size-chart`, {
      method: 'PUT',
      body: { chartId },
    }),

  /** Tabelas de medidas da conta, por tipo de produto e gênero dos anúncios. */
  accountSizeCharts: (mlUserId: string, signal?: AbortSignal) =>
    api<AccountSizeCharts>(`/mercadolivre/size-charts?mlUserId=${enc(mlUserId)}`, { signal }),

  accountSizeChart: (mlUserId: string, chartId: string, signal?: AbortSignal) =>
    api<AccountSizeChartDetail>(
      `/mercadolivre/size-charts/${enc(chartId)}?mlUserId=${enc(mlUserId)}`,
      { signal },
    ),

  /** Colunas pedidas pelo ML para criar uma tabela do tipo de produto e gênero. */
  sizeChartSpec: (mlUserId: string, domainId: string, genderId: string, signal?: AbortSignal) =>
    api<{ spec: SizeGridSpec; measureTypeNames: Record<MeasureType, string> }>(
      `/mercadolivre/size-charts/spec?mlUserId=${enc(mlUserId)}&domainId=${enc(domainId)}&genderId=${enc(genderId)}`,
      { signal },
    ),

  createAccountSizeChart: (mlUserId: string, input: CreateAccountSizeChartInput) =>
    api<AccountSizeChartDetail>('/mercadolivre/size-charts', {
      method: 'POST',
      body: { ...input, mlUserId },
    }),

  renameSizeChart: (mlUserId: string, chartId: string, name: string) =>
    api<AccountSizeChartDetail>(`/mercadolivre/size-charts/${enc(chartId)}`, {
      method: 'PUT',
      body: { name, mlUserId },
    }),

  /** Inclui um tamanho (vale para todos os anúncios que usam a tabela). */
  addSizeChartRow: (mlUserId: string, chartId: string, values: Record<string, string>) =>
    api<AccountSizeChartDetail>(`/mercadolivre/size-charts/${enc(chartId)}/rows`, {
      method: 'POST',
      body: { values, mlUserId },
    }),

  /** Corrige medidas de um tamanho: só as colunas alteradas (rowId "tabela:número"). */
  updateSizeChartRow: (
    mlUserId: string,
    chartId: string,
    rowId: string,
    values: Record<string, string>,
  ) =>
    api<AccountSizeChartDetail>(
      `/mercadolivre/size-charts/${enc(chartId)}/rows/${enc(rowId.split(':').pop() ?? '')}`,
      {
        method: 'PUT',
        body: { values, mlUserId },
      },
    ),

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
