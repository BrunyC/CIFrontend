import { describe, expect, it } from 'vitest'
import { attentionItems, niceMax, percentChange } from './dashboard-api'

describe('percentChange', () => {
  it('compara com o período anterior', () => {
    expect(percentChange(150, 100)).toBe(50)
    expect(percentChange(50, 100)).toBe(-50)
  })
  it('sem nada no período anterior não compara', () => {
    expect(percentChange(100, 0)).toBeNull()
  })
})

describe('niceMax', () => {
  it('arredonda para um teto legível', () => {
    expect(niceMax(0)).toBe(1)
    expect(niceMax(7)).toBe(10)
    expect(niceMax(180)).toBe(200)
    expect(niceMax(2300)).toBe(2500)
    expect(niceMax(599000)).toBe(1000000)
  })
})

describe('attentionItems', () => {
  it('só mostra o que tem algo a fazer, do urgente ao informativo', () => {
    const items = attentionItems({
      dashboard: {
        toShip: 3,
        awaitingPayment: 2,
        stockShortage: 1,
        refundPending: 0,
        expensesOverdue: 0,
        expensesDueToday: 0,
      },
      paid: 2,
      readyToShip: 1,
      outOfStock: 0,
      meliAccounts: [{ status: 'active' }],
    })
    expect(items.map((i) => i.id)).toEqual(['stock-shortage', 'paid', 'ready', 'awaiting-payment'])
    expect(items[0].to).toBe('/pedidos?status=paid')
  })

  it('contas vencidas (urgente) e que vencem hoje levam às contas a pagar', () => {
    const items = attentionItems({
      dashboard: {
        toShip: 0,
        awaitingPayment: 0,
        stockShortage: 0,
        refundPending: 0,
        expensesOverdue: 2,
        expensesDueToday: 1,
      },
    })
    expect(items.map((i) => [i.id, i.count, i.tone, i.to])).toEqual([
      ['expenses-overdue', 2, 'urgent', '/financeiro/contas-a-pagar?situacao=overdue'],
      ['expenses-today', 1, 'warning', '/financeiro/contas-a-pagar?situacao=open'],
    ])
  })

  it('pedidos de dados de comprador (LGPD) a entregar são urgentes', () => {
    expect(attentionItems({ privacyPending: 2 })).toEqual([
      expect.objectContaining({
        id: 'privacy',
        count: 2,
        to: '/privacidade-dos-compradores',
        tone: 'urgent',
      }),
    ])
  })

  it('sem nenhum canal ligado: pede para conectar um primeiro', () => {
    expect(attentionItems({ meliAccounts: [], nuvemshopStores: [] })).toEqual([
      expect.objectContaining({
        id: 'channels',
        label: 'Conecte um canal de venda (Mercado Livre ou Nuvemshop)',
        to: '/integracoes',
        tone: 'urgent',
      }),
    ])
    // Só a Nuvemshop ligada: não cobra o Mercado Livre (e vice-versa).
    expect(attentionItems({ meliAccounts: [], nuvemshopStores: [{ status: 'active' }] })).toEqual(
      [],
    )
    expect(attentionItems({ meliAccounts: [{ status: 'active' }], nuvemshopStores: [] })).toEqual(
      [],
    )
    // Enquanto um dos dois carrega, não pede.
    expect(attentionItems({ meliAccounts: [] })).toEqual([])
  })

  it('canal sem nenhuma conta ativa avisa a desconexão', () => {
    expect(
      attentionItems({
        meliAccounts: [{ status: 'disconnected' }],
        nuvemshopStores: [{ status: 'disconnected' }, { status: 'disconnected' }],
      }).map((i) => [i.id, i.label, i.count]),
    ).toEqual([
      ['meli', 'Conta do Mercado Livre desconectada', 1],
      ['nuvemshop', 'Loja da Nuvemshop desconectada', 2],
    ])
    // Outra loja ativa: a desconectada não é urgente.
    expect(
      attentionItems({
        meliAccounts: [{ status: 'active' }],
        nuvemshopStores: [{ status: 'active' }, { status: 'disconnected' }],
      }),
    ).toEqual([])
  })

  it('anúncios recusados pelo ML levam à lista filtrada dos publicados', () => {
    expect(attentionItems({ listingsRejected: 2 })).toEqual([
      expect.objectContaining({
        id: 'listings-rejected',
        count: 2,
        to: '/anuncios?status=publicados&situacao=recusados',
        tone: 'warning',
      }),
    ])
  })

  it('anúncios alterados no ML levam à lista filtrada dos publicados', () => {
    expect(attentionItems({ listingsChanged: 1 })[0]).toMatchObject({
      id: 'listings-changed',
      to: '/anuncios?status=publicados&situacao=alterados',
    })
  })

  it('enquanto as contas carregam não acusa desconexão', () => {
    expect(attentionItems({})).toEqual([])
  })
})
