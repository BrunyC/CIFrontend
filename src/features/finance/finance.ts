import { formatMoney } from '@/lib/money'
import type { FinanceAmounts } from './finance-api'

/** Períodos prontos do filtro. */
export const PERIODS = [
  { value: '7d', label: 'Últimos 7 dias' },
  { value: '30d', label: 'Últimos 30 dias' },
  { value: '90d', label: 'Últimos 90 dias' },
  { value: 'mes', label: 'Este mês' },
  { value: 'mes-anterior', label: 'Mês passado' },
] as const

export type Period = (typeof PERIODS)[number]['value']
export const DEFAULT_PERIOD: Period = '30d'

const DAY_MS = 24 * 60 * 60_000
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })

/** Dia (AAAA-MM-DD) no horário de Brasília. */
export function brazilDay(date: Date): string {
  return dayFormat.format(date)
}

function shiftDay(day: string, days: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

/** De/até (inclusive) de um período pronto, contando hoje. */
export function periodRange(period: Period, now: Date): { from: string; to: string } {
  const today = brazilDay(now)
  const monthStart = `${today.slice(0, 8)}01`
  switch (period) {
    case '7d':
      return { from: shiftDay(today, -6), to: today }
    case '90d':
      return { from: shiftDay(today, -89), to: today }
    case 'mes':
      return { from: monthStart, to: today }
    case 'mes-anterior': {
      const lastDay = shiftDay(monthStart, -1)
      return { from: `${lastDay.slice(0, 8)}01`, to: lastDay }
    }
    default:
      return { from: shiftDay(today, -29), to: today }
  }
}

/** Baixa um arquivo de texto gerado no servidor (ex.: CSV). */
export function downloadText(file: { filename: string; contentType: string; content: string }) {
  const url = URL.createObjectURL(new Blob([file.content], { type: file.contentType }))
  const a = document.createElement('a')
  a.href = url
  a.download = file.filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Tarifas exibidas: a do canal mais o que ele não detalha. */
export function feesOf(a: Pick<FinanceAmounts, 'saleFee' | 'other'>): number {
  return a.saleFee + a.other
}

/** Complemento da dica do líquido quando houve estorno do canal. */
export function refundedNote(refunded: number): string {
  return refunded > 0 ? ` · ${formatMoney(refunded)} estornado` : ''
}

/** Quanto do bruto sobra (0–100, inteiro); null sem vendas. */
export function netShare(a: Pick<FinanceAmounts, 'gross' | 'net'>): number | null {
  return a.gross > 0 ? Math.round((a.net / a.gross) * 100) : null
}

/** Quanto do vendido sobra depois do custo dos produtos (inteiro); null sem vendas. */
export function marginShare(a: { gross: number; net: number; cost: number }): number | null {
  return a.gross > 0 ? Math.round(((a.net - a.cost) / a.gross) * 100) : null
}

/**
 * "Hoje", "Amanhã", "em 5 dias" até a liberação (dias de Brasília);
 * "Atrasado" quando a data passou e o dinheiro não liberou.
 */
export function releaseIn(date: string, now: Date): string {
  const days = Math.round(
    (Date.parse(`${brazilDay(new Date(date))}T00:00:00Z`) -
      Date.parse(`${brazilDay(now)}T00:00:00Z`)) /
      DAY_MS,
  )
  if (days < 0) return 'Atrasado'
  if (days === 0) return 'Hoje'
  if (days === 1) return 'Amanhã'
  return `em ${days} dias`
}
