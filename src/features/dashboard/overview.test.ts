import { describe, expect, it } from 'vitest'
import type {
  BlingAccount,
  MeliAccount,
  NuvemshopStore,
} from '@/features/integrations/integrations-api'
import { gettingStartedSteps, integrationRows, timeAgo } from './overview'

const NOW = new Date('2026-12-31T15:00:00Z')

const meli = (over: Partial<MeliAccount> = {}): MeliAccount =>
  ({
    mlUserId: '1',
    nickname: 'LOJA_ML',
    status: 'active',
    disconnectReason: null,
    checks: null,
    ...over,
  }) as MeliAccount

const store = (over: Partial<NuvemshopStore> = {}): NuvemshopStore => ({
  storeId: '10',
  name: 'Loja Nuvem',
  url: null,
  status: 'active',
  connectedAt: '2026-12-01T00:00:00Z',
  disconnectedAt: null,
  disconnectReason: null,
  webhooksRegistered: true,
  ...over,
})

const bling = (over: Partial<BlingAccount> = {}): BlingAccount => ({
  companyId: '99',
  name: 'Empresa Bling',
  status: 'active',
  connectedAt: '2026-12-01T00:00:00Z',
  disconnectedAt: null,
  disconnectReason: null,
  ...over,
})

describe('gettingStartedSteps', () => {
  const fresh = {
    companyIssues: 2,
    certificateIssues: 1,
    channelConnected: false,
    products: 0,
    publishedListings: 0,
    orders: 0,
  }

  it('conta nova: todos os passos pendentes, na ordem de configuração', () => {
    const steps = gettingStartedSteps(fresh)
    expect(steps?.map((s) => [s.id, s.done])).toEqual([
      ['company', false],
      ['certificate', false],
      ['channel', false],
      ['product', false],
      ['listing', false],
      ['order', false],
    ])
  })

  it('marca o que já foi feito', () => {
    const steps = gettingStartedSteps({
      ...fresh,
      companyIssues: 0,
      channelConnected: true,
      products: 3,
    })
    expect(steps?.filter((s) => s.done).map((s) => s.id)).toEqual(['company', 'channel', 'product'])
  })

  it('enquanto alguma contagem carrega não mostra nada', () => {
    expect(gettingStartedSteps({ ...fresh, orders: undefined })).toBeNull()
  })
})

describe('timeAgo', () => {
  it('minutos, horas e dias', () => {
    expect(timeAgo('2026-12-31T14:59:40Z', NOW)).toBe('agora')
    expect(timeAgo('2026-12-31T14:55:00Z', NOW)).toBe('há 5 min')
    expect(timeAgo('2026-12-31T12:00:00Z', NOW)).toBe('há 3 h')
    expect(timeAgo('2026-12-30T12:00:00Z', NOW)).toBe('há 1 dia')
    expect(timeAgo('2026-12-28T12:00:00Z', NOW)).toBe('há 3 dias')
  })
})

describe('integrationRows', () => {
  it('problemas primeiro, depois avisos e as que estão funcionando', () => {
    const rows = integrationRows(
      {
        meli: [
          meli({
            checks: {
              ordersCheckedAt: '2026-12-31T14:50:00Z',
              itemsCheckedAt: null,
              itemsQueued: 0,
              missedFeedsCheckedAt: null,
              missedFeedsError: null,
              lastRecovery: null,
              running: false,
            },
          }),
        ],
        nuvemshop: [store({ webhooksRegistered: false })],
        bling: [bling({ status: 'disconnected', disconnectReason: 'revoked' })],
      },
      NOW,
    )
    expect(rows.map((r) => [r.channel, r.state, r.detail])).toEqual([
      ['Bling', 'error', 'Acesso removido no canal: reconecte'],
      ['Nuvemshop', 'warning', 'Avisos da loja não cadastrados: reconecte'],
      ['Mercado Livre', 'ok', 'Pedidos conferidos há 10 min'],
    ])
  })

  it('desconectada pelo próprio vendedor some da lista', () => {
    expect(
      integrationRows({
        meli: [meli({ status: 'disconnected', disconnectReason: 'user_request' })],
        nuvemshop: [],
        bling: [],
      }),
    ).toEqual([])
  })

  it('falha ao recuperar avisos do ML vira aviso', () => {
    const [row] = integrationRows({
      meli: [
        meli({
          checks: {
            ordersCheckedAt: null,
            itemsCheckedAt: null,
            itemsQueued: 0,
            missedFeedsCheckedAt: null,
            missedFeedsError: 'timeout',
            lastRecovery: null,
            running: false,
          },
        }),
      ],
    })
    expect(row).toMatchObject({ state: 'warning', name: 'LOJA_ML' })
  })
})
