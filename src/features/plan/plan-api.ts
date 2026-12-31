import { api } from '@/lib/api'

export type PlanId = 'iniciante' | 'intermediario' | 'avancado'

export interface PlanLimits {
  orders: number
  invoices: number
  storageBytes: number
  users: number
  /** null = sem limite. */
  accountsPerChannel: number | null
  bling: boolean
}

export interface PlanDefinition {
  id: PlanId
  name: string
  /** Centavos por mês. */
  monthlyPrice: number
  /** Centavos por NF-e além da cota. */
  invoiceOveragePrice: number
  support: string
  limits: PlanLimits
}

export type UsageMeterId = 'orders' | 'invoices' | 'storage' | 'users'
/** ok: abaixo de 80%; warning: de 80% até o limite; over: no limite ou acima. */
export type UsageLevel = 'ok' | 'warning' | 'over'

export interface UsageMeter {
  id: UsageMeterId
  /** null: o serviço que conta não respondeu agora. */
  used: number | null
  limit: number
  percent: number | null
  level: UsageLevel
}

export interface CompanyPlan {
  plan: PlanDefinition
  trial: { active: boolean; endsAt: string | null; daysLeft: number | null }
  /** Mês corrente (horário de Brasília), [from, to). */
  period: { from: string; to: string }
  meters: UsageMeter[]
  /** NF-e além da cota no mês e o valor (centavos). */
  invoiceOverage: { count: number; amount: number }
  plans: PlanDefinition[]
}

export const planKeys = {
  current: ['company', 'plan'] as const,
}

export const planApi = {
  get: (signal?: AbortSignal) => api<CompanyPlan>('/company/plan', { signal }),
}
