import { niceMax } from '@/features/dashboard/dashboard-api'

export const CASH_FLOW_HORIZONS = [7, 15, 30, 60, 90] as const
export type CashFlowHorizon = (typeof CASH_FLOW_HORIZONS)[number]
export const DEFAULT_HORIZON: CashFlowHorizon = 30

export function isHorizon(value: number): value is CashFlowHorizon {
  return (CASH_FLOW_HORIZONS as readonly number[]).includes(value)
}

/**
 * Escala do saldo acumulado com o zero no meio: a parte de cima vai até o
 * maior saldo positivo e a de baixo até o mais negativo, cada uma
 * arredondada. `zero` é a posição do zero (0 = topo, 1 = base).
 */
export function balanceScale(balances: readonly number[]): {
  top: number
  bottom: number
  zero: number
} {
  const maxPos = Math.max(0, ...balances)
  const maxNeg = Math.max(0, ...balances.map((b) => -b))
  const top = maxPos > 0 ? niceMax(maxPos) : 0
  const bottom = maxNeg > 0 ? niceMax(maxNeg) : 0
  if (top === 0 && bottom === 0) return { top: 1, bottom: 0, zero: 1 }
  return { top, bottom, zero: top / (top + bottom) }
}
