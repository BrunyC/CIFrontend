import type {
  ImportStatus,
  ImportedItem,
  ImportedLinkState,
  ProductsFromItemsReport,
} from './imported-items-api'

export const LINK_TABS: Array<{ value: ImportedLinkState | 'all'; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'linked', label: 'Vinculados' },
  { value: 'sku_not_found', label: 'SKU fora do catálogo' },
  { value: 'no_sku', label: 'Sem SKU' },
  { value: 'variations', label: 'Variações a vincular' },
]

/** Por que o anúncio não está vinculado (e o que fazer). */
export const LINK_REASONS: Record<Exclude<ImportedLinkState, 'linked'>, string> = {
  sku_not_found: 'Este SKU não está no catálogo',
  no_sku: 'O anúncio não tem SKU no Mercado Livre',
  variations: 'Falta vincular variações: crie o produto com elas ou cadastre os SKUs no catálogo',
}

const ML_STATUS: Record<string, string> = {
  active: 'Ativo',
  paused: 'Pausado',
  closed: 'Encerrado',
  under_review: 'Em revisão',
  inactive: 'Inativo',
}

export function mlStatusLabel(status: string): string {
  return ML_STATUS[status] ?? status
}

/** Estoque no ML diferente do disponível na plataforma (vale conferir). */
export function stockDiffers(item: Pick<ImportedItem, 'available' | 'mlQuantity'>): boolean {
  return item.available !== null && item.mlQuantity !== null && item.available !== item.mlQuantity
}

/** "3 de 4 variações vinculadas" (null no anúncio simples). */
export function variationsSummary(item: Pick<ImportedItem, 'variations'>): string | null {
  const total = item.variations.length
  if (total === 0) return null
  const linked = item.variations.filter((v) => v.link).length
  if (linked === total) {
    return total === 1 ? '1 variação vinculada' : `${total} variações vinculadas`
  }
  return `${linked} de ${total} ${total === 1 ? 'variação vinculada' : 'variações vinculadas'}`
}

/** Produtos do catálogo das variações vinculadas (sem repetir). */
export function variationProducts(
  item: Pick<ImportedItem, 'variations'>,
): Array<{ productId: string; productName: string }> {
  const seen = new Map<string, string>()
  for (const v of item.variations) {
    if (v.link && !seen.has(v.link.productId)) seen.set(v.link.productId, v.link.productName)
  }
  return [...seen].map(([productId, productName]) => ({ productId, productName }))
}

/** Resumo da última importação de uma conta. */
export function importSummary(status: ImportStatus): string {
  if (status.status === 'running') {
    return status.read > 0
      ? `Lendo anúncios no Mercado Livre: ${status.read} lidos…`
      : 'Lendo anúncios no Mercado Livre…'
  }
  if (status.status === 'failed') {
    return `A importação falhou${status.error ? `: ${status.error}` : ''}`
  }
  const total = Object.values(status.counts).reduce((a, b) => a + b, 0)
  const parts = [
    `${total} ${total === 1 ? 'anúncio importado' : 'anúncios importados'}`,
    `${status.counts.linked} ${status.counts.linked === 1 ? 'vinculado' : 'vinculados'}`,
  ]
  if (status.skipped > 0) {
    parts.push(`${status.skipped} já ${status.skipped === 1 ? 'era' : 'eram'} da plataforma`)
  }
  return parts.join(' · ')
}

/** Anúncios por vez na criação de produtos (cada um é lido no ML). */
export const MAX_CREATE_PRODUCTS = 50

/**
 * Dá para criar o produto do anúncio: SKU fora do catálogo, sem SKU ou com
 * variações ainda não vinculadas (o produto nasce com as variações).
 */
export function canCreateProduct(item: Pick<ImportedItem, 'linkState'>): boolean {
  return (
    item.linkState === 'sku_not_found' ||
    item.linkState === 'no_sku' ||
    item.linkState === 'variations'
  )
}

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._\-/]{0,59}$/

/** SKU como o catálogo guarda. */
export function normalizeSkuInput(value: string): string {
  return value.trim().toUpperCase()
}

/** Mensagem de erro do SKU digitado (null quando está certo). */
export function skuInputError(value: string): string | null {
  const sku = normalizeSkuInput(value)
  if (!sku) return 'Informe o SKU'
  if (!SKU_PATTERN.test(sku)) {
    return 'Use letras, números, ".", "_", "-" ou "/", começando por letra ou número (até 60)'
  }
  return null
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Resumo da criação (ou da prévia) dos produtos. */
export function createSummary(report: ProductsFromItemsReport): string {
  const count = (status: string) => report.items.filter((i) => i.status === status).length
  const parts = report.dryRun
    ? [
        count('create') > 0 && plural(count('create'), 'produto a criar', 'produtos a criar'),
        count('link') > 0 && plural(count('link'), 'anúncio a vincular', 'anúncios a vincular'),
      ]
    : [
        count('created') > 0 && plural(count('created'), 'produto criado', 'produtos criados'),
        count('linked') > 0 && plural(count('linked'), 'anúncio vinculado', 'anúncios vinculados'),
      ]
  const errors = count('error')
  if (errors > 0) parts.push(plural(errors, 'com problema', 'com problema'))
  const text = parts.filter(Boolean).join(' · ')
  return text || (report.dryRun ? 'Nada a criar' : 'Nada foi criado')
}
