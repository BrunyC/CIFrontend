/** Meses oferecidos na exportação dos XML (horário de Brasília). */

export interface ExportMonth {
  /** AAAA-MM, como a API recebe. */
  value: string
  label: string
}

const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

/** Ano e mês de hoje em Brasília. */
function currentMonth(now: Date): { year: number; month: number } {
  const [year, month] = now
    .toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
    .split('-')
    .map(Number)
  return { year, month }
}

/**
 * Do mês atual para trás (`count` meses). O mês atual vem marcado como em
 * andamento: ainda pode ganhar notas.
 */
export function exportMonths(now: Date, count = 24): ExportMonth[] {
  const { year, month } = currentMonth(now)
  return Array.from({ length: count }, (_, i) => {
    const index = year * 12 + (month - 1) - i
    const y = Math.floor(index / 12)
    const m = (index % 12) + 1
    const label = `${MONTHS[m - 1]} de ${y}`
    return {
      value: `${y}-${String(m).padStart(2, '0')}`,
      label: i === 0 ? `${label} (em andamento)` : label,
    }
  })
}

/** Padrão: o mês passado, que é o que o contador costuma pedir. */
export function defaultExportMonth(now: Date): string {
  return exportMonths(now, 2)[1].value
}
