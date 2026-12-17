// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeAuth, renderWithAuth } from '@/test/render'
import {
  nuvemshopApi,
  publicationStatus,
  type NuvemshopListing,
  type NuvemshopProductPublication,
} from './nuvemshop-api'
import { NuvemshopProductCard } from './nuvemshop-product-card'

function listing(overrides: Partial<NuvemshopListing> = {}): NuvemshopListing {
  return {
    nuvemshopProductId: 50,
    url: 'https://loja.test/produtos/caneca',
    syncedAt: '2026-12-17T10:00:00Z',
    outdated: false,
    publishing: false,
    visible: true,
    error: null,
    variants: [{ sku: 'CAN-1', stock: 4, stockSyncedAt: null, stockError: null }],
    ...overrides,
  }
}

function view(overrides: Partial<NuvemshopProductPublication> = {}): NuvemshopProductPublication {
  return {
    productId: 'p1',
    blockers: [],
    stores: [
      { storeId: '900', storeName: 'Loja Demo', storeUrl: null, connected: true, listing: null },
    ],
    ...overrides,
  }
}

function auth(role: 'owner' | 'operator') {
  return fakeAuth({
    status: 'authenticated',
    me: {
      user: { id: 'u', name: 'Pessoa', email: 'p@loja.test', role, permissions: [] },
      tenant: { id: 't', name: 'Loja' },
    },
  })
}

function renderCard(
  props: { archived?: boolean; dirty?: boolean } = {},
  role: 'owner' | 'operator' = 'owner',
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderWithAuth(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <NuvemshopProductCard productId="p1" archived={false} dirty={false} {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
    auth(role),
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('publicationStatus', () => {
  it('ordena publicando > erro > não publicado > desatualizado > publicado', () => {
    expect(publicationStatus(null)).toBe('not_published')
    expect(publicationStatus(listing({ publishing: true, error: { message: 'x', at: '' } }))).toBe(
      'publishing',
    )
    expect(publicationStatus(listing({ error: { message: 'x', at: '' } }))).toBe('error')
    expect(publicationStatus(listing({ nuvemshopProductId: null }))).toBe('not_published')
    expect(publicationStatus(listing({ outdated: true }))).toBe('outdated')
    expect(publicationStatus(listing())).toBe('published')
  })
})

describe('NuvemshopProductCard', () => {
  it('sem loja conectada, leva a Integrações', async () => {
    vi.spyOn(nuvemshopApi, 'product').mockResolvedValue(view({ stores: [] }))
    renderCard()
    expect(await screen.findByRole('link', { name: 'Integrações' })).toHaveAttribute(
      'href',
      '/integracoes',
    )
  })

  it('publica na loja e mostra o resultado', async () => {
    vi.spyOn(nuvemshopApi, 'product').mockResolvedValue(view())
    const publish = vi.spyOn(nuvemshopApi, 'publish').mockResolvedValue(
      view({
        stores: [
          {
            storeId: '900',
            storeName: 'Loja Demo',
            storeUrl: null,
            connected: true,
            listing: listing(),
          },
        ],
      }),
    )
    const { user } = renderCard()
    expect(await screen.findByText('Não publicado')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Publicar' }))
    expect(publish).toHaveBeenCalledWith('p1', '900', { visible: true })
    expect(await screen.findByText('Publicado')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Ver na loja/ })).toHaveAttribute(
      'href',
      'https://loja.test/produtos/caneca',
    )
    expect(screen.getByRole('button', { name: 'Atualizar na loja' })).toBeEnabled()
  })

  it('publicar oculto cria oculto; publicado, mostra e oculta', async () => {
    vi.spyOn(nuvemshopApi, 'product').mockResolvedValue(view())
    const hiddenView = view({
      stores: [
        {
          storeId: '900',
          storeName: 'Loja Demo',
          storeUrl: null,
          connected: true,
          listing: listing({ visible: false }),
        },
      ],
    })
    const publish = vi.spyOn(nuvemshopApi, 'publish').mockResolvedValue(hiddenView)
    const setVisibility = vi.spyOn(nuvemshopApi, 'setVisibility').mockResolvedValue(
      view({
        stores: [
          {
            storeId: '900',
            storeName: 'Loja Demo',
            storeUrl: null,
            connected: true,
            listing: listing(),
          },
        ],
      }),
    )
    const { user } = renderCard()
    await user.click(await screen.findByRole('checkbox', { name: /Publicar oculto/ }))
    await user.click(screen.getByRole('button', { name: 'Publicar oculto' }))
    expect(publish).toHaveBeenCalledWith('p1', '900', { visible: false })
    expect(await screen.findByText('Oculto na loja')).toBeInTheDocument()
    // Atualizar não manda a visibilidade.
    expect(screen.queryByRole('checkbox', { name: /Publicar oculto/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mostrar na loja' }))
    expect(setVisibility).toHaveBeenCalledWith('p1', '900', true)
    expect(await screen.findByRole('button', { name: 'Ocultar' })).toBeInTheDocument()
    expect(screen.queryByText('Oculto na loja')).not.toBeInTheDocument()
  })

  it('pendências bloqueiam publicar', async () => {
    vi.spyOn(nuvemshopApi, 'product').mockResolvedValue(
      view({ blockers: ['Informe o preço de venda do produto.'] }),
    )
    renderCard()
    expect(await screen.findByText('Informe o preço de venda do produto.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled()
  })

  it('operador sem permissão não publica nem remove', async () => {
    vi.spyOn(nuvemshopApi, 'product').mockResolvedValue(
      view({
        stores: [
          {
            storeId: '900',
            storeName: 'Loja Demo',
            storeUrl: null,
            connected: true,
            listing: listing(),
          },
        ],
      }),
    )
    renderCard({}, 'operator')
    expect(await screen.findByRole('button', { name: 'Atualizar na loja' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Remover' })).not.toBeInTheDocument()
  })

  it('com alterações não salvas, publicar espera o salvamento', async () => {
    vi.spyOn(nuvemshopApi, 'product').mockResolvedValue(view())
    renderCard({ dirty: true })
    expect(await screen.findByRole('button', { name: 'Publicar' })).toHaveAttribute(
      'title',
      'Salve as alterações do produto antes de publicar',
    )
  })

  it('mostra erro da publicação e estoque recusado', async () => {
    vi.spyOn(nuvemshopApi, 'product').mockResolvedValue(
      view({
        stores: [
          {
            storeId: '900',
            storeName: 'Loja Demo',
            storeUrl: null,
            connected: true,
            listing: listing({
              error: { message: 'A Nuvemshop está fora do ar.', at: '2026-12-17T10:00:00Z' },
              variants: [{ sku: 'CAN-1', stock: 4, stockSyncedAt: null, stockError: 'Recusado' }],
            }),
          },
        ],
      }),
    )
    renderCard()
    expect(await screen.findByText('A Nuvemshop está fora do ar.')).toBeInTheDocument()
    expect(screen.getByText('CAN-1: Recusado')).toBeInTheDocument()
  })

  it('remover pede confirmação', async () => {
    vi.spyOn(nuvemshopApi, 'product').mockResolvedValue(
      view({
        stores: [
          {
            storeId: '900',
            storeName: 'Loja Demo',
            storeUrl: null,
            connected: true,
            listing: listing(),
          },
        ],
      }),
    )
    const remove = vi.spyOn(nuvemshopApi, 'remove').mockResolvedValue(undefined)
    const { user } = renderCard()
    await user.click(await screen.findByRole('button', { name: 'Remover' }))
    expect(remove).not.toHaveBeenCalled()

    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Remover da loja' }))
    expect(remove).toHaveBeenCalledWith('p1', '900')
  })
})
