import type { StockCheckStatusView } from '@/features/listings/listings-api'

/** Um resultado mais velho que isso é refeito sozinho ao abrir a conferência. */
export const STOCK_CHECK_STALE_MS = 10 * 60_000

/**
 * Ao abrir a conferência: começa uma nova se não houver resultado ou se o
 * último for antigo. Uma conferência já rodando só é acompanhada.
 */
export function shouldAutoStart(view: StockCheckStatusView, now = Date.now()): boolean {
  if (view.status === 'running') return false
  if (!view.result) return true
  return now - new Date(view.result.checkedAt).getTime() > STOCK_CHECK_STALE_MS
}

/** Porcentagem lida (0 a 100); sem total ainda, 0. */
export function stockCheckPercent(view: Pick<StockCheckStatusView, 'processed' | 'total'>): number {
  if (view.total <= 0) return 0
  return Math.min(100, Math.round((view.processed / view.total) * 100))
}
