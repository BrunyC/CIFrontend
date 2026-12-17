// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  integrationsApi,
  type MeliAccount,
  type NuvemshopStore,
} from '@/features/integrations/integrations-api'
import { fakeAuth, renderWithAuth } from '@/test/render'
import { NO_SALES_CHANNELS } from './sales-channels'
import { SalesChannelsPicker } from './sales-channels-picker'

function store(overrides: Partial<NuvemshopStore>): NuvemshopStore {
  return {
    storeId: '900',
    name: 'Loja Demo',
    url: null,
    status: 'active',
    connectedAt: '2026-12-01T10:00:00Z',
    disconnectedAt: null,
    disconnectReason: null,
    webhooksRegistered: true,
    ...overrides,
  }
}

const auth = (role: 'owner' | 'operator') =>
  fakeAuth({
    status: 'authenticated',
    me: {
      user: { id: 'u', name: 'Pessoa', email: 'p@loja.test', role, permissions: [] },
      tenant: { id: 't', name: 'Loja' },
    },
  })

function renderPicker(role: 'owner' | 'operator' = 'owner') {
  const onChange = vi.fn()
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const result = renderWithAuth(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <SalesChannelsPicker value={NO_SALES_CHANNELS} onChange={onChange} />
      </MemoryRouter>
    </QueryClientProvider>,
    auth(role),
  )
  return { ...result, onChange }
}

beforeEach(() => {
  vi.spyOn(integrationsApi, 'meliAccounts').mockResolvedValue([
    { mlUserId: '1', status: 'active' } as MeliAccount,
  ])
  vi.spyOn(integrationsApi, 'nuvemshopStores').mockResolvedValue([
    store({}),
    store({ storeId: '901', name: 'Loja Antiga', status: 'disconnected' }),
  ])
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('SalesChannelsPicker', () => {
  it('lista só as lojas conectadas e marca a escolhida', async () => {
    const { user, onChange } = renderPicker()
    await user.click(await screen.findByRole('checkbox', { name: /Nuvemshop: Loja Demo/ }))
    expect(onChange).toHaveBeenCalledWith({ meli: false, nuvemshopStoreIds: ['900'] })

    await user.click(screen.getByRole('checkbox', { name: /Mercado Livre/ }))
    expect(onChange).toHaveBeenCalledWith({ meli: true, nuvemshopStoreIds: [] })
    expect(screen.queryByText(/Loja Antiga/)).not.toBeInTheDocument()
  })

  it('sem lojas conectadas, leva a Integrações', async () => {
    vi.mocked(integrationsApi.meliAccounts).mockResolvedValue([])
    vi.mocked(integrationsApi.nuvemshopStores).mockResolvedValue([])
    renderPicker()
    expect(await screen.findByRole('link', { name: 'Integrações' })).toHaveAttribute(
      'href',
      '/integracoes',
    )
  })

  it('não aparece para quem não pode publicar anúncios', () => {
    renderPicker('operator')
    expect(screen.queryByText('Canais de venda')).not.toBeInTheDocument()
  })
})
