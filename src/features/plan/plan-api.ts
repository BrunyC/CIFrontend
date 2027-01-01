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
  /** Personalização sob medida (menus, telas e layout feitos para a empresa). */
  customization: boolean
}

export interface PlanDefinition {
  id: PlanId
  name: string
  /** Centavos por mês. */
  monthlyPrice: number
  /** Centavos por NF-e além da cota. */
  invoiceOveragePrice: number
  support: string
  /** Atendimento na frente da fila. */
  prioritySupport: boolean
  limits: PlanLimits
}

export type BillingCycle = 'mensal' | 'trimestral' | 'semestral' | 'anual'

export interface BillingCycleDefinition {
  id: BillingCycle
  name: string
  months: number
  /** Desconto sobre a mensalidade, em %. */
  discountPercent: number
}

export interface PlanSubscription {
  cycle: BillingCycle
  startedAt: string
  /** Fim do período atual; depois renova pelo mesmo período. */
  renewsAt: string
  /** Valor do período, em centavos. */
  amount: number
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
  /** null: ainda no teste grátis. */
  subscription: PlanSubscription | null
  /** Mês corrente (horário de Brasília), [from, to). */
  period: { from: string; to: string }
  meters: UsageMeter[]
  /** NF-e além da cota no mês e o valor (centavos). */
  invoiceOverage: { count: number; amount: number }
  plans: PlanDefinition[]
  cycles: BillingCycleDefinition[]
}

export interface ChangePlanInput {
  plan: PlanId
  cycle: BillingCycle
}

/** O que está em uso e passa do limite do plano escolhido. */
export interface PlanChangeBlocker {
  kind: 'users' | 'mercadolivre' | 'nuvemshop' | 'bling'
  current: number
  limit: number
  /** O que ajustar (texto do backend). */
  message: string
}

export interface PlanChangeCheck {
  plan: PlanId
  blockers: PlanChangeBlocker[]
}

/** Código da recusa da troca com uso acima do limite (409). */
export const PLAN_LIMIT_EXCEEDED = 'PLAN_LIMIT_EXCEEDED'

export const planKeys = {
  current: ['company', 'plan'] as const,
  check: (plan: PlanId) => ['company', 'plan', 'check', plan] as const,
}

export const planApi = {
  get: (signal?: AbortSignal) => api<CompanyPlan>('/company/plan', { signal }),
  /** Assina ou troca de plano/período (vale na hora; sem cobrança por enquanto). */
  change: (input: ChangePlanInput) =>
    api<CompanyPlan>('/company/plan', { method: 'PUT', body: input }),
  /** O que ajustar antes de trocar (rebaixar só quando o uso couber no plano). */
  check: (plan: PlanId) =>
    api<PlanChangeCheck>('/company/plan/check', { method: 'POST', body: { plan } }),
}
