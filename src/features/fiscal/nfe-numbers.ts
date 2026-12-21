import type { NfeVoidView, NumberGap, NumberRange } from './nfe-api'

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

/** Dia do prazo no horário de Brasília (o prazo é o fim do dia 10 lá). */
const brazilDay = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeZone: 'America/Sao_Paulo',
})

/** Dias antes do prazo em que o aviso fica amarelo. */
export const VOID_DEADLINE_WARNING_DAYS = 5

export type GapDeadline =
  { kind: 'none' } | { kind: 'open' | 'soon' | 'overdue'; deadline: Date; label: string }

/** Situação do prazo para inutilizar a faixa. */
export function gapDeadline(gap: Pick<NumberGap, 'deadline'>, now: Date = new Date()): GapDeadline {
  if (!gap.deadline) return { kind: 'none' }
  const deadline = new Date(gap.deadline)
  const day = brazilDay.format(deadline)
  const left = deadline.getTime() - now.getTime()
  if (left < 0) return { kind: 'overdue', deadline, label: `Prazo venceu em ${day}` }
  const soon = left <= VOID_DEADLINE_WARNING_DAYS * 24 * 60 * 60_000
  return { kind: soon ? 'soon' : 'open', deadline, label: `Inutilizar até ${day}` }
}

/** Faixas com o prazo vencido. */
export function overdueGaps(
  series: readonly { gaps: readonly Pick<NumberGap, 'deadline'>[] }[],
  now: Date = new Date(),
): number {
  return series.reduce(
    (sum, s) => sum + s.gaps.filter((g) => gapDeadline(g, now).kind === 'overdue').length,
    0,
  )
}
