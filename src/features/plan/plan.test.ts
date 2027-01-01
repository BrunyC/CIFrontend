import { describe, expect, it } from 'vitest'
import {
  allowedAfterTrial,
  bytesLabel,
  cyclePeriodText,
  cyclePrice,
  meterText,
  planAttentionItems,
  showTrialReminder,
  trialStatus,
  trialText,
} from './plan'
import type { CompanyPlan, UsageMeter } from './plan-api'

const meter = (over: Partial<UsageMeter>): UsageMeter => ({
  id: 'orders',
  used: 0,
  limit: 300,
  percent: 0,
  level: 'ok',
  ...over,
})

const plan = (over: Partial<CompanyPlan> = {}): CompanyPlan => ({
  plan: {
    id: 'iniciante',
    name: 'Básico',
    monthlyPrice: 6900,
    invoiceOveragePrice: 25,
    support: 'E-mail e WhatsApp',
    prioritySupport: false,
    limits: {
      orders: 300,
      invoices: 100,
      storageBytes: 2 * 1024 ** 3,
      users: 2,
      accountsPerChannel: 1,
      bling: false,
      customization: false,
    },
    usagePricing: null,
  },
  trial: { active: false, endsAt: null, daysLeft: null },
  subscription: null,
  period: { from: '2026-12-01T03:00:00.000Z', to: '2027-01-01T03:00:00.000Z' },
  meters: [],
  invoiceOverage: { count: 0, amount: 0 },
  usageCharges: null,
  plans: [],
  cycles: [],
  ...over,
})

describe('textos do plano', () => {
  it('tamanho em KB, MB e GB', () => {
    expect(bytesLabel(512 * 1024)).toBe('512 KB')
    expect(bytesLabel(12.4 * 1024 ** 2)).toBe('12,4 MB')
    expect(bytesLabel(2 * 1024 ** 3)).toBe('2 GB')
  })

  it('medidor mostra o usado e o limite no formato dele', () => {
    expect(meterText(meter({ used: 1200, limit: 1500 }))).toBe('1.200 de 1.500')
    expect(meterText(meter({ id: 'storage', used: 1024 ** 3, limit: 2 * 1024 ** 3 }))).toBe(
      '1 GB de 2 GB',
    )
    expect(meterText(meter({ used: null, percent: null }))).toBe('Contagem indisponível agora')
  })

  it('teste grátis: dias que faltam, último dia e fim', () => {
    expect(trialText({ active: true, endsAt: '2027-01-30T12:00:00Z', daysLeft: 5 })).toMatch(
      /^Teste grátis: faltam 5 dias \(até 30\/01\/2027\)\.$/,
    )
    expect(trialText({ active: true, endsAt: '2027-01-30T12:00:00Z', daysLeft: 0 })).toMatch(
      /termina hoje/,
    )
    expect(trialText({ active: false, endsAt: '2027-01-30T12:00:00Z', daysLeft: 0 })).toMatch(
      /terminou em 30\/01\/2027/,
    )
    expect(trialText({ active: false, endsAt: null, daysLeft: null })).toBeNull()
  })
})

describe('plano sem limite', () => {
  it('medidor mostra só o uso', () => {
    expect(meterText(meter({ id: 'orders', used: 1200, limit: null, percent: null }))).toBe(
      '1.200 · sem limite',
    )
  })

  it('sem limite não gera aviso na Visão geral', () => {
    const items = planAttentionItems(
      plan({ meters: [meter({ id: 'orders', used: 9000, limit: null, percent: null })] }),
    )
    expect(items).toEqual([])
  })
})

describe('planAttentionItems', () => {
  it('nada enquanto carrega ou com tudo abaixo de 80%', () => {
    expect(planAttentionItems(undefined)).toEqual([])
    expect(planAttentionItems(plan({ meters: [meter({ used: 10, percent: 3 })] }))).toEqual([])
  })

  it('perto do limite avisa com a porcentagem; acima vira alerta', () => {
    const items = planAttentionItems(
      plan({
        meters: [
          meter({ id: 'orders', used: 250, percent: 83, level: 'warning' }),
          meter({ id: 'storage', used: 3, limit: 2, percent: 150, level: 'over' }),
          meter({ id: 'users', used: 2, limit: 2, percent: 100, level: 'over' }),
        ],
      }),
    )
    expect(items.map((i) => [i.id, i.badge, i.tone, i.to])).toEqual([
      ['plan-orders', '83%', 'info', '/plano'],
      ['plan-storage', '150%', 'warning', '/plano'],
      // Usuários no limite só impedem novos convites: aviso leve.
      ['plan-users', '100%', 'info', '/plano'],
    ])
  })

  it('notas além da cota mostram quantas e o valor', () => {
    const [item] = planAttentionItems(
      plan({
        meters: [meter({ id: 'invoices', used: 130, limit: 100, percent: 130, level: 'over' })],
        invoiceOverage: { count: 30, amount: 750 },
      }),
    )
    expect(item.badge).toBe('+30')
    expect(item.label).toMatch(/NF-e além da cota do plano neste mês \(R\$\s7,50\)/)
  })

  it('teste grátis acabando: avisa nos últimos 7 dias', () => {
    const trial = (daysLeft: number) =>
      planAttentionItems(
        plan({ trial: { active: true, endsAt: '2027-01-30T12:00:00Z', daysLeft } }),
      )
    expect(trial(8)).toEqual([])
    expect(trial(3)[0]).toMatchObject({ id: 'plan-trial', badge: '3 dias' })
    expect(trial(0)[0]).toMatchObject({ badge: 'hoje' })
  })
})

describe('assinatura e teste grátis', () => {
  const now = Date.UTC(2027, 0, 10, 12)

  it('preço do período com desconto', () => {
    const plan = { monthlyPrice: 16900 }
    expect(cyclePrice(plan, { months: 1, discountPercent: 0 })).toEqual({
      monthly: 16900,
      total: 16900,
    })
    expect(cyclePrice(plan, { months: 12, discountPercent: 15 })).toEqual({
      monthly: 14365,
      total: 172380,
    })
  })

  it('texto do período', () => {
    expect(cyclePeriodText({ months: 1 })).toBe('por mês')
    expect(cyclePeriodText({ months: 3 })).toBe('a cada 3 meses')
    expect(cyclePeriodText({ months: 12 })).toBe('por ano')
  })

  it('situação do teste', () => {
    expect(trialStatus(null, now)).toMatchObject({ inTrial: false, expired: false })
    expect(trialStatus(new Date(now + 5.5 * 86_400_000).toISOString(), now)).toMatchObject({
      expired: false,
      daysLeft: 5,
    })
    expect(trialStatus(new Date(now).toISOString(), now)).toMatchObject({ expired: true })
  })

  it('aviso só nos últimos 5 dias, até o último', () => {
    const at = (days: number) => trialStatus(new Date(now + days * 86_400_000).toISOString(), now)
    expect(showTrialReminder(at(6.5))).toBe(false)
    expect(showTrialReminder(at(5.5))).toBe(true)
    expect(showTrialReminder(at(1.2))).toBe(true)
    expect(showTrialReminder(at(0.3))).toBe(true)
    expect(showTrialReminder(at(-1))).toBe(false)
    expect(showTrialReminder(trialStatus(null, now))).toBe(false)
  })

  it('depois do teste, só as telas do menu do usuário', () => {
    expect(allowedAfterTrial('/plano')).toBe(true)
    expect(allowedAfterTrial('/empresa')).toBe(true)
    expect(allowedAfterTrial('/usuarios')).toBe(true)
    expect(allowedAfterTrial('/')).toBe(false)
    expect(allowedAfterTrial('/pedidos')).toBe(false)
    expect(allowedAfterTrial('/planos')).toBe(false)
  })
})
