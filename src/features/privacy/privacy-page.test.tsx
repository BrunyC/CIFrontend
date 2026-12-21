// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeAuth, renderWithAuth } from '@/test/render'
import * as finance from '@/features/finance/finance'
import { exportFilename, privacyApi, type PrivacyRequest } from './privacy-api'
import { PrivacyPage } from './privacy-page'

function request(overrides: Partial<PrivacyRequest> = {}): PrivacyRequest {
  return {
    id: 'r1',
    kind: 'access',
    channel: 'nuvemshop',
    accountId: '8640050',
    buyer: { externalId: '5', email: 'comprador@cardoso.test', phone: null, document: null },
    orders: [{ id: 'o19', number: 19 }],
    status: 'pending',
    erased: null,
    createdAt: '2026-12-17T12:00:00Z',
    doneAt: null,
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

function renderPage(role: 'owner' | 'operator' = 'owner') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderWithAuth(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PrivacyPage />
      </MemoryRouter>
    </QueryClientProvider>,
    auth(role),
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('exportFilename', () => {
  it('usa o e-mail (ou o id) sem caracteres estranhos', () => {
    expect(exportFilename(request())).toBe('dados-do-comprador-comprador-cardoso-test.json')
    expect(
      exportFilename(
        request({ buyer: { externalId: '5', email: null, phone: null, document: null } }),
      ),
    ).toBe('dados-do-comprador-5.json')
  })
})

describe('PrivacyPage', () => {
  it('pedido de dados: baixa o arquivo e marca como entregue', async () => {
    vi.spyOn(privacyApi, 'list').mockResolvedValue({ items: [request()], pending: 1 })
    vi.spyOn(privacyApi, 'export').mockResolvedValue({ pedidos: [] })
    const markDone = vi.spyOn(privacyApi, 'markDone').mockResolvedValue(request({ status: 'done' }))
    const download = vi.spyOn(finance, 'downloadText').mockImplementation(() => {})
    const { user } = renderPage()

    expect(await screen.findByText('A entregar')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '#19' })).toHaveAttribute('href', '/pedidos/o19')

    await user.click(screen.getByRole('button', { name: 'Baixar dados' }))
    expect(download).toHaveBeenCalledWith(
      expect.objectContaining({
        filename: 'dados-do-comprador-comprador-cardoso-test.json',
        contentType: 'application/json',
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Marcar como entregue' }))
    expect(markDone).toHaveBeenCalledWith('r1')
  })

  it('apagar: só o registro, com quantos mantiveram os dados da nota', async () => {
    vi.spyOn(privacyApi, 'list').mockResolvedValue({
      items: [
        request({
          kind: 'erasure',
          status: 'done',
          buyer: { externalId: '5', email: null, phone: null, document: null },
          erased: { orders: 3, fiscalKept: 1, purchaseKept: 1 },
          orders: [
            { id: 'o19', number: 19 },
            { id: 'o21', number: 21 },
          ],
        }),
      ],
      pending: 0,
    })
    renderPage()
    expect(await screen.findByText('Dados apagados')).toBeInTheDocument()
    expect(
      screen.getByText(
        /3 pedidos alterados \(1 com nota fiscal mantêm nome, CPF\/CNPJ e endereço; 1 com compra concluída mantêm nome, CPF\/CNPJ e endereço de entrega\)/,
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Baixar dados' })).not.toBeInTheDocument()
  })

  it('operador sem permissão não carrega a lista', async () => {
    const list = vi.spyOn(privacyApi, 'list')
    renderPage('operator')
    expect(await screen.findByText(/Só quem pode alterar os dados da empresa/)).toBeInTheDocument()
    expect(list).not.toHaveBeenCalled()
  })
})
