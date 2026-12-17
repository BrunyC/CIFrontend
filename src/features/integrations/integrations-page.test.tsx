// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeAuth, renderWithAuth } from '@/test/render'
import {
  integrationsApi,
  type BlingAccount,
  type MeliAccount,
  type NuvemshopStore,
} from './integrations-api'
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
  vi.spyOn(integrationsApi, 'nuvemshopStores').mockResolvedValue([])
  vi.spyOn(integrationsApi, 'authorizeNuvemshop').mockResolvedValue({
    authorizationUrl: 'https://nuvem/a',
  })
  vi.spyOn(integrationsApi, 'blingAccounts').mockResolvedValue([])
  vi.spyOn(integrationsApi, 'authorizeBling').mockResolvedValue({
    authorizationUrl: 'https://bling/a',
  })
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

function store(overrides: Partial<NuvemshopStore>): NuvemshopStore {
  return {
    storeId: '900',
    name: 'Minha Nuvem',
    url: 'https://minhanuvem.lojavirtualnuvem.com.br',
    status: 'active',
    connectedAt: '2026-12-01T10:00:00Z',
    disconnectedAt: null,
    disconnectReason: null,
    webhooksRegistered: true,
    ...overrides,
  }
}

describe('IntegrationsPage (Nuvemshop)', () => {
  it('sem lojas: Conectar abre a autorização da Nuvemshop', async () => {
    const { user } = renderPage()
    expect(await screen.findByText('Nenhuma loja conectada.')).toBeInTheDocument()

    // O Bling (sem conta) também tem Conectar; o da Nuvemshop vem antes.
    await user.click(screen.getAllByRole('button', { name: 'Conectar' })[0])
    expect(integrationsApi.authorizeNuvemshop).toHaveBeenCalled()
    expect(integrationsApi.authorizeMeli).not.toHaveBeenCalled()
    expect(assign).toHaveBeenCalledWith('https://nuvem/a')
  })

  it('lista a loja conectada e a desinstalada, que reconecta pelo mesmo fluxo', async () => {
    vi.mocked(integrationsApi.nuvemshopStores).mockResolvedValue([
      store({}),
      store({
        storeId: '901',
        name: 'Loja Antiga',
        status: 'disconnected',
        disconnectedAt: '2026-12-02T10:00:00Z',
        disconnectReason: 'revoked',
      }),
    ])
    const { user } = renderPage()

    expect(await screen.findByText('Minha Nuvem')).toBeInTheDocument()
    expect(screen.getByText(/O app foi desinstalado na Nuvemshop/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Conectar outra loja' })).toBeInTheDocument()

    // O ML do beforeEach também tem uma conta desconectada: o último Reconectar é o da loja.
    const reconnect = screen.getAllByRole('button', { name: 'Reconectar' }).at(-1)
    await user.click(reconnect as HTMLElement)
    expect(integrationsApi.authorizeNuvemshop).toHaveBeenCalled()
  })

  it('avisa quando o aviso de desinstalação não foi cadastrado', async () => {
    vi.mocked(integrationsApi.nuvemshopStores).mockResolvedValue([
      store({ webhooksRegistered: false }),
    ])
    renderPage()
    expect(
      await screen.findByText(/Não foi possível cadastrar o aviso de desinstalação/),
    ).toBeInTheDocument()
  })
})

function blingAccount(overrides: Partial<BlingAccount>): BlingAccount {
  return {
    companyId: '555',
    name: 'Empresa Bling',
    status: 'active',
    connectedAt: '2026-12-01T10:00:00Z',
    disconnectedAt: null,
    disconnectReason: null,
    ...overrides,
  }
}

describe('IntegrationsPage (Bling)', () => {
  it('sem conta: Conectar abre a autorização do Bling', async () => {
    vi.mocked(integrationsApi.nuvemshopStores).mockResolvedValue([store({})])
    const { user } = renderPage()
    expect(await screen.findByText('Bling (ERP)')).toBeInTheDocument()

    await user.click(await screen.findByRole('button', { name: 'Conectar' }))
    expect(integrationsApi.authorizeBling).toHaveBeenCalled()
    expect(integrationsApi.authorizeNuvemshop).not.toHaveBeenCalled()
    expect(assign).toHaveBeenCalledWith('https://bling/a')
  })

  it('conta conectada esconde Conectar e permite desconectar', async () => {
    vi.mocked(integrationsApi.nuvemshopStores).mockResolvedValue([store({})])
    vi.mocked(integrationsApi.blingAccounts).mockResolvedValue([blingAccount({})])
    const disconnect = vi.spyOn(integrationsApi, 'disconnectBling').mockResolvedValue()
    const { user } = renderPage()

    expect(await screen.findByText('Empresa Bling')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Conectar' })).not.toBeInTheDocument()

    // ML, Nuvemshop e Bling têm Desconectar; o do Bling é o último.
    await user.click(screen.getAllByRole('button', { name: 'Desconectar' }).at(-1) as HTMLElement)
    expect(await screen.findByText(/o acesso é revogado lá/)).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Desconectar' }).at(-1) as HTMLElement)
    expect(disconnect).toHaveBeenCalledWith('555')
  })

  it('conta que perdeu o acesso reconecta pelo mesmo fluxo', async () => {
    vi.mocked(integrationsApi.blingAccounts).mockResolvedValue([
      blingAccount({
        status: 'disconnected',
        disconnectedAt: '2026-12-02T10:00:00Z',
        disconnectReason: 'token_invalid',
      }),
    ])
    const { user } = renderPage()

    expect(await screen.findByText(/O Bling deixou de aceitar o acesso/)).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Reconectar' }).at(-1) as HTMLElement)
    expect(integrationsApi.authorizeBling).toHaveBeenCalled()
  })
})
