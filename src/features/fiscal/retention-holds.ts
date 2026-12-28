import { normalizeReason } from './invoice'
import type { RetentionHold, RetentionHoldInput } from './retention-holds-api'

/** Mesmo limite do backend para o motivo e a resolução. */
export const HOLD_TEXT_MIN = 10
export const HOLD_TEXT_MAX = 500

/** Só os dígitos da chave colada (com espaços, pontos ou do DANFE). */
export const keyDigits = (value: string) => value.replace(/\D/g, '')

export function textValid(text: string): boolean {
  const length = normalizeReason(text).length
  return length >= HOLD_TEXT_MIN && length <= HOLD_TEXT_MAX
}

/** O pedido de bloqueio, se o formulário estiver completo (null: falta algo). */
export function holdInput(
  scope: RetentionHold['scope'],
  accessKey: string,
  reason: string,
): RetentionHoldInput | null {
  if (!textValid(reason)) return null
  if (scope === 'company') return { scope, reason: normalizeReason(reason) }
  const key = keyDigits(accessKey)
  return key.length === 44 ? { scope, accessKey: key, reason: normalizeReason(reason) } : null
}

/** Título do bloqueio na lista. */
export function holdTitle(hold: Pick<RetentionHold, 'scope' | 'document'>): string {
  return hold.scope === 'company' ? 'Empresa toda' : (hold.document?.label ?? 'NF-e')
}

/** A empresa toda está bloqueada (um aviso no topo). */
export function companyHeld(holds: readonly RetentionHold[] | undefined): boolean {
  return !!holds?.some((h) => h.active && h.scope === 'company')
}
