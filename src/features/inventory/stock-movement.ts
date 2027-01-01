import type { HistoryMovementType, MovementType } from './inventory-api'

/** Mesmo limite do backend: protege contra erro de digitação. */
export const MAX_QUANTITY = 1_000_000

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  entry: 'Entrada',
  exit: 'Saída',
  count: 'Contagem',
}

export const HISTORY_LABELS: Record<HistoryMovementType, string> = {
  ...MOVEMENT_LABELS,
  sale: 'Venda',
  sale_reverted: 'Venda desfeita',
  purchase_return: 'Devolução ao fornecedor',
  purchase_return_reverted: 'Devolução ao fornecedor cancelada',
  purchase_entry: 'Compra (nota do fornecedor)',
}

export type MovementPreview =
  { ok: true; onHand: number; delta: number } | { ok: false; error: string | null }

/**
 * Saldo depois da movimentação, para mostrar antes de confirmar. Espelha as
 * regras do backend (saldo nunca negativo; entrada e saída a partir de 1).
 * `error` null = ainda não há quantidade para calcular (campo vazio).
 */
export function previewMovement(
  type: MovementType,
  onHand: number,
  quantity: number | null,
): MovementPreview {
  if (quantity === null) return { ok: false, error: null }
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) {
    return {
      ok: false,
      error: `Use um número inteiro até ${MAX_QUANTITY.toLocaleString('pt-BR')}.`,
    }
  }
  switch (type) {
    case 'entry':
      if (quantity < 1) return { ok: false, error: 'Informe quantas unidades entraram.' }
      return { ok: true, onHand: onHand + quantity, delta: quantity }
    case 'exit':
      if (quantity < 1) return { ok: false, error: 'Informe quantas unidades saíram.' }
      if (quantity > onHand) {
        return {
          ok: false,
          error: `Saída maior que o saldo: há ${formatQuantity(onHand)} em estoque.`,
        }
      }
      return { ok: true, onHand: onHand - quantity, delta: -quantity }
    case 'count':
      return { ok: true, onHand: quantity, delta: quantity - onHand }
  }
}

/** Quantidade digitada: só dígitos; vazio = null; outra coisa = NaN (inválida). */
export function parseQuantity(value: string): number | null {
  const trimmed = value.trim().replace(/\./g, '')
  if (trimmed === '') return null
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

export function formatQuantity(value: number): string {
  return value.toLocaleString('pt-BR')
}

/** "+3", "-2", "0": variação registrada no histórico. */
export function formatDelta(value: number): string {
  return value > 0 ? `+${formatQuantity(value)}` : formatQuantity(value)
}
