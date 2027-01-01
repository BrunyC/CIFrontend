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

/** Preços por uso, em centavos (plano sem mensalidade). */
export interface UsagePricing {
  invoice: number
  order: number
  storageGb: number
}

/**
 * Plano da empresa. Pode ser um plano fora da tabela (combinado com o
 * suporte): limites null = sem limite e cobrança pelo uso em `usagePricing`.
 */
export interface CurrentPlan extends Omit<PlanDefinition, 'id' | 'limits'> {
  id: string
  limits: Omit<PlanLimits, 'orders' | 'invoices' | 'storageBytes' | 'users'> & {
    orders: number | null
    invoices: number | null
    storageBytes: number | null
    users: number | null
  }
  usagePricing: UsagePricing | null
}

export interface UsageChargeItem {
  id: 'invoices' | 'orders' | 'storage'
  /** GB no armazenamento (2 casas). */
  quantity: number
  /** Centavos por unidade. */
  unitPrice: number
  /** Centavos. */
  amount: number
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
  /** null = sem limite. */
  limit: number | null
  percent: number | null
  level: UsageLevel
}

export interface CompanyPlan {
  plan: CurrentPlan
  trial: { active: boolean; endsAt: string | null; daysLeft: number | null }
  /** null: ainda no teste grátis. */
  subscription: PlanSubscription | null
  /** Mês corrente (horário de Brasília), [from, to). */
  period: { from: string; to: string }
  meters: UsageMeter[]
  /** NF-e além da cota no mês e o valor (centavos). */
  invoiceOverage: { count: number; amount: number }
  /** Cobrança pelo uso do mês até agora (só plano com `usagePricing`); total null sem contagem. */
  usageCharges: { items: UsageChargeItem[]; total: number | null } | null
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
