import { describe, expect, it } from 'vitest'
import { bytesLabel, meterText, planAttentionItems, trialText } from './plan'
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
    name: 'Iniciante',
    monthlyPrice: 6900,
    invoiceOveragePrice: 25,
    support: 'E-mail',
    limits: {
      orders: 300,
      invoices: 100,
      storageBytes: 2 * 1024 ** 3,
      users: 2,
      accountsPerChannel: 1,
      bling: false,
    },
  },
  trial: { active: false, endsAt: null, daysLeft: null },
  period: { from: '2026-12-01T03:00:00.000Z', to: '2027-01-01T03:00:00.000Z' },
  meters: [],
  invoiceOverage: { count: 0, amount: 0 },
  plans: [],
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
