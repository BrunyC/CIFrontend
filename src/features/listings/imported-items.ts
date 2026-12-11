import type {
  GroupReport,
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

/** Anúncios por grupo (um produto com variações). */
export const MIN_GROUP_ITEMS = 2
export const MAX_GROUP_ITEMS = 50
export const MAX_GROUP_ATTRIBUTES = 3

/** Pode entrar num produto com variações: simples e sem vínculo. */
export function canGroup(item: Pick<ImportedItem, 'linkState' | 'variationCount'>): boolean {
  return (
    item.variationCount === 0 && (item.linkState === 'sku_not_found' || item.linkState === 'no_sku')
  )
}

export interface GroupDraft {
  name: string
  attributes: string[]
  items: Array<{ id: string; mlSku: string | null; sku: string; values: string[] }>
}

export interface GroupDraftErrors {
  name: string | null
  attributes: string | null
  /** Por anúncio: SKU e valores. */
  items: Record<string, string | null>
}

/** Confere o formulário antes de mandar (o servidor confere de novo). */
export function groupDraftErrors(draft: GroupDraft): GroupDraftErrors {
  const name = draft.name.trim()
  const names = draft.attributes.map((a) => a.trim())
  let attributes: string | null = null
  if (names.length === 0 || names.some((n) => !n))
    attributes = 'Dê um nome a cada atributo (ex.: Cor)'
  else if (names.some((n) => n.length > 30)) attributes = 'Use no máximo 30 caracteres no atributo'
  else if (new Set(names.map((n) => n.toLowerCase())).size !== names.length)
    attributes = 'Atributo repetido'
  const combos = new Map<string, string>()
  const items: Record<string, string | null> = {}
  for (const item of draft.items) {
    const values = item.values.map((v) => v.trim())
    let error: string | null = null
    if (!item.mlSku) error = skuInputError(item.sku)
    if (!error && values.some((v) => !v)) error = 'Preencha os valores'
    if (!error && values.some((v) => v.length > 50)) error = 'Use no máximo 50 caracteres no valor'
    const key = values.join('\u0000').toLowerCase()
    if (!error && values.every(Boolean)) {
      if (combos.has(key)) error = 'Mesma combinação de outro anúncio'
      else combos.set(key, item.id)
    }
    items[item.id] = error
  }
  return {
    name: name.length < 2 || name.length > 150 ? 'O nome deve ter entre 2 e 150 caracteres' : null,
    attributes,
    items,
  }
}

export function hasGroupErrors(errors: GroupDraftErrors): boolean {
  return !!errors.name || !!errors.attributes || Object.values(errors.items).some(Boolean)
}

/** Resumo da prévia ou da criação do produto com variações. */
export function groupSummary(report: GroupReport): string {
  const n = report.items.length
  const photos = report.images > 0 ? ` e ${plural(report.images, 'foto', 'fotos')}` : ''
  if (report.status === 'error') return report.message ?? 'O produto não pode ser criado'
  if (report.status === 'create') return `Pronto para criar com ${n} variações${photos}`
  const stock = report.items.reduce((sum, i) => sum + (i.stockEntry ?? 0), 0)
  return `Produto criado com ${n} variações e anúncios vinculados${stock > 0 ? `; ${stock} no estoque` : ''}`
}
