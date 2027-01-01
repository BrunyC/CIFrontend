import type { BillingCycleDefinition, PlanDefinition } from './plan-api'

const GB = 1024 ** 3

/**
 * Planos e períodos para a página inicial, que é pública e não consulta a
 * API. Cópia de `PLANS` e `BILLING_CYCLE_DEFS` do backend (libs/contracts):
 * mudou lá, muda aqui.
 */
export const PLAN_CATALOG: PlanDefinition[] = [
  {
    id: 'iniciante',
    name: 'Básico',
    monthlyPrice: 6900,
    invoiceOveragePrice: 25,
    support: 'E-mail e WhatsApp',
    prioritySupport: false,
    limits: {
      orders: 300,
      invoices: 100,
      storageBytes: 2 * GB,
      users: 2,
      accountsPerChannel: 1,
      bling: false,
      customization: false,
    },
  },
  {
    id: 'intermediario',
    name: 'Intermediário',
    monthlyPrice: 16900,
    invoiceOveragePrice: 25,
    support: 'E-mail e WhatsApp',
    prioritySupport: false,
    limits: {
      orders: 1500,
      invoices: 500,
      storageBytes: 10 * GB,
      users: 5,
      accountsPerChannel: 3,
      bling: true,
      customization: false,
    },
  },
  {
    id: 'avancado',
    name: 'Avançado',
    monthlyPrice: 44900,
    invoiceOveragePrice: 25,
    support: 'Prioritário por e-mail e WhatsApp',
    prioritySupport: true,
    limits: {
      orders: 6000,
      invoices: 1500,
      storageBytes: 50 * GB,
      users: 15,
      accountsPerChannel: null,
      bling: true,
      customization: true,
    },
  },
]

export const CYCLE_CATALOG: BillingCycleDefinition[] = [
  { id: 'mensal', name: 'Mensal', months: 1, discountPercent: 0 },
  { id: 'trimestral', name: 'Trimestral', months: 3, discountPercent: 5 },
  { id: 'semestral', name: 'Semestral', months: 6, discountPercent: 10 },
  { id: 'anual', name: 'Anual', months: 12, discountPercent: 15 },
]

/** Canais de venda inclusos em todos os planos (a Shopee entra aqui quando chegar). */
export const PLAN_SALES_CHANNELS = 'Mercado Livre e Nuvemshop'

/** Dias de teste grátis de uma conta nova. */
export const TRIAL_DAYS = 30

/** Plano do teste grátis (cópia de `TRIAL_PLAN` do backend). */
export const TRIAL_PLAN_ID = 'intermediario'

export const TRIAL_PLAN_NAME =
  PLAN_CATALOG.find((p) => p.id === TRIAL_PLAN_ID)?.name ?? 'Intermediário'
