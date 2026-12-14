// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeAuth, renderWithAuth } from '@/test/render'
import { integrationsApi, type MeliAccount } from './integrations-api'
import { IntegrationsPage } from './integrations-page'

const checks = {
  ordersCheckedAt: null,
  itemsCheckedAt: null,
  itemsQueued: 0,
  missedFeedsCheckedAt: null,
  missedFeedsError: null,
  lastRecovery: null,
  running: false,
}

function account(overrides: Partial<MeliAccount>): MeliAccount {
  return {
    mlUserId: '111',
    nickname: 'LOJA_A',
    siteId: 'MLB',
    status: 'active',
    connectedAt: '2026-12-01T10:00:00Z',
    disconnectedAt: null,
    disconnectReason: null,
    userProductSeller: true,
    mercadoEnvios: true,
    checks,
    ...overrides,
  }
}

const owner = fakeAuth({
  status: 'authenticated',
  me: {
    user: { id: 'u', name: 'Dona', email: 'dona@loja.test', role: 'owner' },
    tenant: { id: 't', name: 'Loja' },
  },
})

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderWithAuth(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <IntegrationsPage />
      </MemoryRouter>
    </QueryClientProvider>,
    owner,
  )
}

const assign = vi.fn()

beforeEach(() => {
  vi.spyOn(integrationsApi, 'meliAccounts').mockResolvedValue([
    account({}),
    account({
      mlUserId: '222',
      nickname: 'LOJA_B',
      status: 'disconnected',
      disconnectedAt: '2026-12-02T10:00:00Z',
      disconnectReason: 'user_request',
    }),
  ])
  vi.spyOn(integrationsApi, 'authorizeMeli').mockResolvedValue({ authorizationUrl: 'https://ml/a' })
  vi.spyOn(integrationsApi, 'reconnectMeli').mockResolvedValue({ authorizationUrl: 'https://ml/r' })
  vi.stubGlobal('location', { ...window.location, assign, hostname: 'app.test' })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  assign.mockReset()
})

describe('IntegrationsPage (Mercado Livre)', () => {
  it('Conectar sempre pede uma conta nova', async () => {
    const { user } = renderPage()
    await user.click(await screen.findByRole('button', { name: 'Conectar outra conta' }))

    expect(integrationsApi.authorizeMeli).toHaveBeenCalled()
    expect(integrationsApi.reconnectMeli).not.toHaveBeenCalled()
    expect(assign).toHaveBeenCalledWith('https://ml/a')
  })

  it('conta desconectada por você tem Reconectar próprio, que reconecta só ela', async () => {
    const { user } = renderPage()
    const buttons = await screen.findAllByRole('button', { name: 'Reconectar' })
    expect(buttons).toHaveLength(1)

    await user.click(buttons[0])
    expect(integrationsApi.reconnectMeli).toHaveBeenCalledWith('222')
    expect(integrationsApi.authorizeMeli).not.toHaveBeenCalled()
    expect(assign).toHaveBeenCalledWith('https://ml/r')
  })

  it('avisa a conta sem Mercado Envios', async () => {
    vi.mocked(integrationsApi.meliAccounts).mockResolvedValue([account({ mercadoEnvios: false })])
    renderPage()
    expect(await screen.findByText(/Esta conta está sem Mercado Envios/)).toBeInTheDocument()
  })
})
