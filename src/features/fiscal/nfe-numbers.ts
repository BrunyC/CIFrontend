import type { NfeVoidView, NumberRange } from './nfe-api'

/** "nº 7" ou "nº 11 a 24". */
export function formatRange({ from, to }: NumberRange): string {
  return from === to ? `nº ${from}` : `nº ${from} a ${to}`
}

/** Quantos números a faixa tem. */
export function rangeSize({ from, to }: NumberRange): number {
  return to - from + 1
}

/**
 * Confere a faixa escolhida dentro da faixa sem nota: devolve o problema
 * ou null quando dá para inutilizar.
 */
export function rangeProblem(range: NumberRange, gap: NumberRange): string | null {
  const { from, to } = range
  if (!Number.isInteger(from) || !Number.isInteger(to)) return 'Informe os dois números.'
  if (from > to) return 'O número inicial deve ser menor ou igual ao final.'
  if (from < gap.from || to > gap.to) {
    return `Escolha números entre ${gap.from} e ${gap.to}.`
  }
  return null
}

export const VOID_STATUS_LABELS: Record<NfeVoidView['status'], string> = {
  processing: 'Inutilizando…',
  voided: 'Inutilizada',
  refused: 'Recusada',
}

/** Alguma inutilização ainda esperando a SEFAZ (a tela acompanha). */
export function hasPendingVoid(voids: readonly Pick<NfeVoidView, 'status'>[] | undefined) {
  return !!voids?.some((v) => v.status === 'processing')
}
