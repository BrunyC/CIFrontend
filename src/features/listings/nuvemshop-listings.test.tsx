// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { catalogApi } from '@/features/catalog/catalog-api'
import { fakeAuth, renderWithAuth } from '@/test/render'
import {
  nuvemshopListingsApi,
  type NuvemshopListingRow,
  type NuvemshopListingsPage,
} from './nuvemshop-api'
import { ListingsPage } from './listings-page'

function row(overrides: Partial<NuvemshopListingRow> = {}): NuvemshopListingRow {
  return {
    productId: 'p1',
    storeId: '900',
    storeName: 'Loja Demo',
    productName: 'Caneca',
    imageUrl: null,
    skus: ['CAN-1'],
    priceMin: 3000,
    priceMax: 3000,
    stock: 4,
    stockErrors: 0,
    status: 'published',
    visible: true,
    queued: null,
    url: 'https://loja.test/caneca',
    syncedAt: '2026-12-17T10:00:00Z',
    error: null,
    ...overrides,
  }
}

function page(overrides: Partial<NuvemshopListingsPage> = {}): NuvemshopListingsPage {
  return {
    items: [
      row(),
      row({
        productId: 'p2',
        storeId: '901',
        storeName: 'Loja Dois',
        productName: 'Camiseta',
        status: 'error',
        error: 'Informe o preço de venda do produto.',
      }),
    ],
    total: 2,
    page: 1,
    pageSize: 25,
    counts: { all: 2, queued: 0, error: 1, outdated: 0, published: 1 },
    stores: [
      { storeId: '900', name: 'Loja Demo', connected: true },
      { storeId: '901', name: 'Loja Dois', connected: true },
    ],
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

function renderPage(url = '/anuncios?canal=nuvemshop') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderWithAuth(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[url]}>
        <ListingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
    owner,
  )
}

beforeEach(() => {
  vi.spyOn(nuvemshopListingsApi, 'list').mockResolvedValue(page())
  vi.spyOn(nuvemshopListingsApi, 'bulkPublish').mockResolvedValue({ queued: 1 })
  vi.spyOn(nuvemshopListingsApi, 'bulkRemove').mockResolvedValue({ queued: 1 })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Anúncios da Nuvemshop', () => {
  it('lista produtos com loja, situação, erro e contagens', async () => {
    renderPage()
    expect(await screen.findByRole('link', { name: 'Caneca' })).toHaveAttribute(
      'href',
      '/produtos/p1',
    )
    expect(screen.getByText('Informe o preço de venda do produto.')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Com erro (1)' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver Caneca na loja' })).toHaveAttribute(
      'href',
      'https://loja.test/caneca',
    )
    // Duas lojas: mostra a coluna Loja.
    expect(screen.getByRole('cell', { name: 'Loja Dois' })).toBeInTheDocument()
  })

  it('filtra pela situação da URL', async () => {
    renderPage('/anuncios?canal=nuvemshop&situacao=com-erro')
    await screen.findByRole('link', { name: 'Caneca' })
    expect(nuvemshopListingsApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'error' }),
      expect.anything(),
    )
  })

  it('atualizar em lote manda um pedido por loja', async () => {
    const { user } = renderPage()
    await user.click(await screen.findByRole('checkbox', { name: 'Selecionar todos desta página' }))
    await user.click(screen.getByRole('button', { name: 'Atualizar na loja' }))
    expect(nuvemshopListingsApi.bulkPublish).toHaveBeenCalledWith('900', ['p1'])
    expect(nuvemshopListingsApi.bulkPublish).toHaveBeenCalledWith('901', ['p2'])
  })

  it('remover pede confirmação', async () => {
    const { user } = renderPage()
    await user.click(await screen.findByRole('checkbox', { name: 'Selecionar Caneca' }))
    await user.click(screen.getByRole('button', { name: 'Remover da loja' }))
    expect(nuvemshopListingsApi.bulkRemove).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Remover da loja' }))
    expect(nuvemshopListingsApi.bulkRemove).toHaveBeenCalledWith('900', ['p1'])
  })

  it('sem loja conectada, leva a Integrações', async () => {
    vi.mocked(nuvemshopListingsApi.list).mockResolvedValue(
      page({
        items: [],
        total: 0,
        counts: { all: 0, queued: 0, error: 0, outdated: 0, published: 0 },
        stores: [],
      }),
    )
    renderPage()
    expect(await screen.findByRole('link', { name: 'Ir para Integrações' })).toHaveAttribute(
      'href',
      '/integracoes',
    )
  })

  it('publicar produtos escolhe do catálogo e põe na fila', async () => {
    vi.spyOn(catalogApi, 'list').mockResolvedValue({
      items: [
        {
          id: 'p9',
          name: 'Boné',
          brand: null,
          kind: 'standard',
          status: 'active',
          variantCount: 1,
          skus: ['BON-1'],
          priceMin: 5000,
          priceMax: 5000,
          imageUrl: null,
          updatedAt: '2026-12-17T10:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 10,
    })
    const { user } = renderPage()
    await user.click(await screen.findByRole('button', { name: 'Publicar produtos' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(await within(dialog).findByRole('checkbox', { name: /Boné/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Publicar' }))
    expect(nuvemshopListingsApi.bulkPublish).toHaveBeenCalledWith('900', ['p9'], {})
  })

  it('publicar ocultos manda a visibilidade', async () => {
    vi.spyOn(catalogApi, 'list').mockResolvedValue({
      items: [
        {
          id: 'p9',
          name: 'Boné',
          brand: null,
          kind: 'standard',
          status: 'active',
          variantCount: 1,
          skus: ['BON-1'],
          priceMin: 5000,
          priceMax: 5000,
          imageUrl: null,
          updatedAt: '2026-12-17T10:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 10,
    })
    const { user } = renderPage()
    await user.click(await screen.findByRole('button', { name: 'Publicar produtos' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(await within(dialog).findByRole('checkbox', { name: /Boné/ }))
    await user.click(within(dialog).getByRole('checkbox', { name: /Publicar ocultos/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Publicar' }))
    expect(nuvemshopListingsApi.bulkPublish).toHaveBeenCalledWith('900', ['p9'], {
      visible: false,
    })
  })

  it('produto oculto tem selo na lista', async () => {
    vi.spyOn(nuvemshopListingsApi, 'list').mockResolvedValue(
      page({ items: [row({ visible: false })] }),
    )
    renderPage()
    expect(await screen.findByText('Oculto')).toBeInTheDocument()
  })
})
