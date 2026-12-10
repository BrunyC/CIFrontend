import type { ImportStatus, ImportedItem, ImportedLinkState } from './imported-items-api'

export const LINK_TABS: Array<{ value: ImportedLinkState | 'all'; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'linked', label: 'Vinculados' },
  { value: 'sku_not_found', label: 'SKU fora do catálogo' },
  { value: 'no_sku', label: 'Sem SKU' },
  { value: 'variations', label: 'Com variações' },
]

/** Por que o anúncio não está vinculado (e o que fazer). */
export const LINK_REASONS: Record<Exclude<ImportedLinkState, 'linked'>, string> = {
  sku_not_found: 'Cadastre um produto com este SKU para vincular',
  no_sku: 'O anúncio não tem SKU no Mercado Livre',
  variations: 'Anúncio com variações no formato antigo: vínculo ainda não disponível',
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
