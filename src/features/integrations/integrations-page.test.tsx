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
  vi.spyOn(integrationsApi, 'blingProductSync').mockResolvedValue({
    enabled: false,
    run: null,
    counts: { pending: 0, synced: 0, error: 0, skipped: 0 },
    retrying: 0,
    problems: [],
  })
  vi.spyOn(integrationsApi, 'blingStockSync').mockResolvedValue({
    deposit: null,
    counts: { pending: 0, synced: 0, error: 0, skipped: 0 },
    retrying: 0,
    problems: [],
  })
  vi.spyOn(integrationsApi, 'blingOrderSync').mockResolvedValue({
    enabled: false,
    startedAt: null,
    counts: { pending: 0, waiting: 0, synced: 0, error: 0, skipped: 0 },
    retrying: 0,
    problems: [],
    privacy: { done: 0, pending: 0, problems: [] },
  })
  vi.spyOn(integrationsApi, 'setBlingOrderSync').mockResolvedValue({
    enabled: true,
    startedAt: '2026-12-17T20:00:00Z',
    counts: { pending: 0, waiting: 0, synced: 0, error: 0, skipped: 0 },
    retrying: 0,
    problems: [],
    privacy: { done: 2, pending: 1, problems: [] },
  })
  vi.spyOn(integrationsApi, 'startBlingProductSync').mockResolvedValue({ queued: 4 })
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

  it('conta conectada: Enviar produtos liga o envio e manda todos', async () => {
    vi.mocked(integrationsApi.blingAccounts).mockResolvedValue([blingAccount({})])
    const { user } = renderPage()

    expect(await screen.findByText(/Os produtos ainda não foram enviados/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enviar produtos ao Bling' }))
    expect(integrationsApi.startBlingProductSync).toHaveBeenCalledWith('555')
  })

  it('mostra a situação do envio e os produtos que não foram', async () => {
    vi.mocked(integrationsApi.blingAccounts).mockResolvedValue([blingAccount({})])
    vi.mocked(integrationsApi.blingProductSync).mockResolvedValue({
      enabled: true,
      run: { startedAt: '2026-12-17T12:00:00Z', total: 14 },
      counts: { pending: 0, synced: 12, error: 1, skipped: 1 },
      retrying: 0,
      problems: [
        {
          productId: 'p1',
          productName: 'Kit Verão',
          status: 'skipped',
          message: 'Kit com variações ainda não vai ao Bling (só o kit de um SKU)',
        },
        {
          productId: 'p2',
          productName: 'Boné',
          status: 'error',
          message: 'Bling respondeu 400: NCM inválido',
        },
      ],
    })
    renderPage()

    expect(
      await screen.findByText(/12 produtos no Bling · 1 com erro · 1 não enviado/),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar todos de novo' })).toBeInTheDocument()
    expect(screen.getByText(/Envio concluído/)).toBeInTheDocument()
    expect(screen.getByText('Ver os 2 produtos com pendência')).toBeInTheDocument()
    expect(screen.getByText(/NCM inválido/)).toBeInTheDocument()
  })

  it('estoque: saldo em dia no depósito e SKUs recusados', async () => {
    vi.mocked(integrationsApi.blingAccounts).mockResolvedValue([blingAccount({})])
    vi.mocked(integrationsApi.blingProductSync).mockResolvedValue({
      enabled: true,
      run: { startedAt: '2026-12-17T12:00:00Z', total: 3 },
      counts: { pending: 0, synced: 3, error: 0, skipped: 0 },
      retrying: 0,
      problems: [],
    })
    vi.mocked(integrationsApi.blingStockSync).mockResolvedValue({
      deposit: { id: 9, name: 'Geral' },
      counts: { pending: 0, synced: 4, error: 1, skipped: 1 },
      retrying: 0,
      problems: [
        {
          variantId: 'v1',
          sku: 'CAM-P',
          productName: 'Camiseta',
          status: 'error',
          message: 'Bling respondeu 400: produto sem controle de estoque',
        },
        {
          variantId: 'v2',
          sku: 'KIT-1',
          productName: 'Kit',
          status: 'skipped',
          message: 'Produto ainda não está no Bling',
        },
      ],
    })
    renderPage()

    expect(
      await screen.findByText(
        /Estoque: saldo de 4 SKUs em dia no Bling no depósito "Geral" · 1 com erro/,
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Ver 1 SKU com saldo pendente')).toBeInTheDocument()
    expect(screen.getByText(/sem controle de estoque/)).toBeInTheDocument()
    expect(screen.queryByText('KIT-1')).not.toBeInTheDocument()
  })

  it('estoque só aparece depois do primeiro envio de produtos', async () => {
    vi.mocked(integrationsApi.blingAccounts).mockResolvedValue([blingAccount({})])
    renderPage()

    expect(await screen.findByText(/Os produtos ainda não foram enviados/)).toBeInTheDocument()
    expect(integrationsApi.blingStockSync).not.toHaveBeenCalled()
  })

  it('pedidos: Enviar pedidos ao Bling liga o envio dos pedidos novos', async () => {
    vi.mocked(integrationsApi.blingAccounts).mockResolvedValue([blingAccount({})])
    const { user } = renderPage()

    expect(
      await screen.findByText(/Os pedidos não vão ao Bling.*no Bling também são alterados\./),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enviar pedidos ao Bling' }))
    expect(integrationsApi.setBlingOrderSync).toHaveBeenCalledWith('555', true)
    expect(await screen.findByText(/Pedidos vão ao Bling desde/)).toBeInTheDocument()
    expect(
      screen.getByText(
        /LGPD: quando um comprador pede a exclusão dos dados.*2 contatos anonimizados · 1 na fila\./,
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Parar envio de pedidos' })).toBeInTheDocument()
  })

  it('pedidos: situação, aguardando pagamento e pedidos recusados', async () => {
    vi.mocked(integrationsApi.blingAccounts).mockResolvedValue([blingAccount({})])
    vi.mocked(integrationsApi.blingOrderSync).mockResolvedValue({
      enabled: true,
      startedAt: '2026-12-17T20:00:00Z',
      counts: { pending: 0, waiting: 1, synced: 3, error: 1, skipped: 2 },
      retrying: 0,
      problems: [
        {
          orderId: 'o9',
          orderNumber: 21,
          status: 'error',
          message: 'Bling respondeu 400: contato inválido',
        },
      ],
      privacy: {
        done: 0,
        pending: 0,
        problems: [{ orderNumbers: [19, 22], status: 'error', message: 'Nome inválido' }],
      },
    })
    renderPage()

    expect(
      await screen.findByText(/3 no Bling · 1 aguardando pagamento · 1 com erro/),
    ).toBeInTheDocument()
    expect(screen.getByText('Ver 1 pedido com pendência')).toBeInTheDocument()
    expect(screen.getByText('Pedido #21')).toBeInTheDocument()
    expect(screen.getByText(/contato inválido/)).toBeInTheDocument()
    expect(screen.getByText('Ver 1 exclusão (LGPD) com pendência no Bling')).toBeInTheDocument()
    expect(screen.getByText('#19, #22')).toBeInTheDocument()
    expect(screen.getByText(/Nome inválido/)).toBeInTheDocument()
  })

  it('envio em andamento: barra com X de Y, aviso de nova tentativa e botão travado', async () => {
    vi.mocked(integrationsApi.blingAccounts).mockResolvedValue([blingAccount({})])
    vi.mocked(integrationsApi.blingProductSync).mockResolvedValue({
      enabled: true,
      run: { startedAt: '2026-12-17T12:00:00Z', total: 8 },
      counts: { pending: 3, synced: 5, error: 0, skipped: 0 },
      retrying: 1,
      problems: [
        { productId: 'p3', productName: 'Boné', status: 'retrying', message: 'Bling indisponível' },
      ],
    })
    renderPage()

    expect(await screen.findByText('Enviando produtos ao Bling: 5 de 8')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Envio de produtos ao Bling' })).toHaveAttribute(
      'aria-valuenow',
      '63',
    )
    expect(screen.getByText(/1 produto aguarda nova tentativa/)).toBeInTheDocument()
    expect(screen.getByText(/tentando de novo: Bling indisponível/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar todos de novo' })).toBeDisabled()
  })

  it('alteração avulsa fora de uma rodada mostra só quantas faltam', async () => {
    vi.mocked(integrationsApi.blingAccounts).mockResolvedValue([blingAccount({})])
    vi.mocked(integrationsApi.blingProductSync).mockResolvedValue({
      enabled: true,
      run: { startedAt: '2026-12-17T12:00:00Z', total: 0 },
      counts: { pending: 1, synced: 8, error: 0, skipped: 0 },
      retrying: 0,
      problems: [],
    })
    renderPage()

    expect(await screen.findByText('Enviando 1 alteração ao Bling')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })
})
