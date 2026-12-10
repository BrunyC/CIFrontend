import { formatMoney } from '@/lib/money'
import type { ExternalChange, PublishedItem } from './listings-api'
import { itemStatusLabel } from './publication'

/** Motivos do ML (`sub_status`) que valem explicar ao vendedor. */
const REASONS: Record<string, string> = {
  paused_by_seller: 'pausado pelo vendedor no site do Mercado Livre',
  deleted: 'excluído no Mercado Livre',
  suspended: 'suspenso pelo Mercado Livre',
  banned: 'bloqueado pelo Mercado Livre',
  forbidden: 'bloqueado pelo Mercado Livre',
  freezed: 'congelado pelo Mercado Livre',
  waiting_for_patch: 'o Mercado Livre pede correções',
  held: 'retido pelo Mercado Livre',
}

/** Tem alteração feita no ML ainda não resolvida? */
export function hasMlChange(change: ExternalChange | null | undefined): boolean {
  return !!(change?.price || change?.status)
}

/** Algum item do anúncio foi alterado direto no ML? */
export function listingChangedOnMl(items: Pick<PublishedItem, 'externalChange'>[]): boolean {
  return items.some((i) => hasMlChange(i.externalChange))
}

/** O que mudou num item, em frases curtas. */
export function mlChangeLines(change: ExternalChange | null | undefined): string[] {
  if (!change) return []
  const lines: string[] = []
  if (change.status) {
    const reasons = [
      ...new Set(change.status.reasons.flatMap((r) => (REASONS[r] ? [REASONS[r]] : []))),
    ]
    lines.push(
      `Situação: ${itemStatusLabel(change.status.ml)} no Mercado Livre (era ${itemStatusLabel(
        change.status.before,
      ).toLowerCase()})${reasons.length > 0 ? `: ${reasons.join(', ')}` : ''}`,
    )
  }
  if (change.price) {
    lines.push(
      `Preço: ${formatMoney(change.price.ml)} no Mercado Livre (enviado: ${formatMoney(
        change.price.sent,
      )})`,
    )
  }
  return lines
}
