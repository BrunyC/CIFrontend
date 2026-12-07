import { ApiError } from '@/lib/api'
import type { ListingRow, PublishError, PublishedItem } from './listings-api'

/** Rascunho pronto para publicar (situação verificada agora, ou a última conhecida). */
export function isReadyRow(row: Pick<ListingRow, 'status' | 'readiness' | 'ready'>): boolean {
  return row.status === 'draft' && (row.readiness?.ready ?? row.ready)
}

/** Mensagem e motivos de uma falha ao publicar (os motivos vêm do ML). */
export interface PublishFailure {
  message: string
  causes: string[]
}

export function publishFailureOf(err: unknown): PublishFailure {
  if (err instanceof ApiError) {
    const causes = (err.body as { causes?: unknown } | undefined)?.causes
    return {
      message: err.messages.join(' '),
      causes: Array.isArray(causes) ? causes.filter((c): c is string => typeof c === 'string') : [],
    }
  }
  return { message: 'Não foi possível publicar. Tente de novo.', causes: [] }
}

export function storedFailure(error: PublishError | null): PublishFailure | null {
  return error ? { message: error.message, causes: error.causes } : null
}

const ITEM_STATUS_LABELS: Record<string, string> = {
  active: 'Ativo',
  paused: 'Pausado',
  closed: 'Encerrado',
  under_review: 'Em revisão',
  inactive: 'Inativo',
  payment_required: 'Aguardando pagamento',
  not_yet_active: 'Ativando',
}

/** Situação do item no ML em português. */
export function itemStatusLabel(status: string): string {
  return ITEM_STATUS_LABELS[status] ?? status
}

/** Link do item no ML (o permalink, ou o endereço padrão a partir do id). */
export function itemUrl(item: Pick<PublishedItem, 'mlItemId' | 'permalink'>): string {
  if (item.permalink) return item.permalink
  const match = /^([A-Z]{3})(\d+)$/.exec(item.mlItemId)
  return match
    ? `https://produto.mercadolivre.com.br/${match[1]}-${match[2]}`
    : 'https://www.mercadolivre.com.br'
}

/** "1 anúncio" / "3 anúncios" (no ML cada variação vira um anúncio da família). */
export function itemCountLabel(count: number): string {
  return count === 1 ? '1 anúncio' : `${count} anúncios`
}
