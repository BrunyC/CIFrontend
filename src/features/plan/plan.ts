import type { AttentionItem } from '@/features/dashboard/dashboard-api'
import { formatMoney } from '@/lib/money'
import type { CompanyPlan, UsageMeter, UsageMeterId } from './plan-api'

export const PLAN_PATH = '/plano'

export const METER_LABELS: Record<UsageMeterId, string> = {
  orders: 'Pedidos no mês',
  invoices: 'NF-e no mês',
  storage: 'Fotos e anexos',
  users: 'Usuários',
}

const GB = 1024 ** 3
const MB = 1024 ** 2

/** "850 KB", "12,4 MB", "1,5 GB". */
export function bytesLabel(bytes: number): string {
  if (bytes >= GB) {
    return `${(bytes / GB).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB`
  }
  if (bytes >= MB) {
    return `${(bytes / MB).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
  }
  return `${Math.round(bytes / 1024).toLocaleString('pt-BR')} KB`
}

/** Valor do medidor no formato dele (bytes no armazenamento). */
export function meterValue(id: UsageMeterId, value: number): string {
  return id === 'storage' ? bytesLabel(value) : value.toLocaleString('pt-BR')
}

/** "120 de 300" (ou "—" quando a contagem não chegou). */
export function meterText(meter: UsageMeter): string {
  if (meter.used === null) return 'Contagem indisponível agora'
  return `${meterValue(meter.id, meter.used)} de ${meterValue(meter.id, meter.limit)}`
}

const DAY = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })

export function trialText(trial: CompanyPlan['trial']): string | null {
  if (!trial.endsAt) return null
  const end = DAY.format(new Date(trial.endsAt))
  if (!trial.active) return `O teste grátis terminou em ${end}.`
  if (trial.daysLeft === 0) return `O teste grátis termina hoje (${end}).`
  return `Teste grátis: faltam ${trial.daysLeft} ${trial.daysLeft === 1 ? 'dia' : 'dias'} (até ${end}).`
}

/** Dias antes do fim do teste em que a Visão geral começa a avisar. */
const TRIAL_NOTICE_DAYS = 7

const METER_ATTENTION: Record<UsageMeterId, { warning: string; over: string }> = {
  orders: {
    warning: 'Pedidos do mês perto do limite do plano',
    over: 'Pedidos do mês acima do limite do plano',
  },
  invoices: {
    warning: 'NF-e do mês perto da cota do plano',
    over: 'NF-e além da cota do plano neste mês',
  },
  storage: {
    warning: 'Fotos e anexos perto do limite do plano',
    over: 'Fotos e anexos acima do limite do plano',
  },
  users: {
    warning: 'Usuários perto do limite do plano',
    over: 'Usuários no limite do plano',
  },
}

/**
 * Avisos do plano na Visão geral: medidor a partir de 80% e teste perto do
 * fim. A contagem mostrada é a porcentagem usada (ou as notas além da cota).
 */
export function planAttentionItems(plan: CompanyPlan | undefined): AttentionItem[] {
  if (!plan) return []
  const items: AttentionItem[] = []
  for (const meter of plan.meters) {
    if (meter.level === 'ok' || meter.percent === null) continue
    // Usuários: chegar ao limite só impede convidar mais alguém (aviso leve).
    const over = meter.level === 'over' && meter.id !== 'users'
    const overage = meter.id === 'invoices' ? plan.invoiceOverage : null
    items.push({
      id: `plan-${meter.id}`,
      label:
        overage && overage.count > 0
          ? `${METER_ATTENTION.invoices.over} (${formatMoney(overage.amount)})`
          : METER_ATTENTION[meter.id][meter.level],
      count: overage && overage.count > 0 ? overage.count : meter.percent,
      badge: overage && overage.count > 0 ? `+${overage.count}` : `${meter.percent}%`,
      to: PLAN_PATH,
      tone: over ? 'warning' : 'info',
    })
  }
  const { trial } = plan
  if (trial.active && trial.daysLeft !== null && trial.daysLeft <= TRIAL_NOTICE_DAYS) {
    items.push({
      id: 'plan-trial',
      label: 'O teste grátis está perto do fim',
      count: trial.daysLeft,
      badge:
        trial.daysLeft === 0
          ? 'hoje'
          : `${trial.daysLeft} ${trial.daysLeft === 1 ? 'dia' : 'dias'}`,
      to: PLAN_PATH,
      tone: 'info',
    })
  }
  return items
}
