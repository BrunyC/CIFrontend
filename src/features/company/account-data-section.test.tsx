// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserRole } from '@/features/auth/auth-api'
import { fakeAuth, renderWithAuth } from '@/test/render'
import { AccountDataSection } from './account-data-section'
import { companyApi, type DataExport } from './company-api'

function renderAs(role: UserRole) {
  const auth = fakeAuth({
    status: 'authenticated',
    me: {
      user: { id: 'u', name: 'Dona', email: 'dona@loja.test', role },
      tenant: { id: 't', name: 'Loja Testes' },
    },
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderWithAuth(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AccountDataSection companyName="Loja Testes" />
      </MemoryRouter>
    </QueryClientProvider>,
    auth,
  )
}

const job = (over: Partial<DataExport> = {}): DataExport => ({
  id: 'e1',
  status: 'queued',
  requestedAt: '2026-12-15T17:30:00.000Z',
  finishedAt: null,
  fileName: null,
  size: null,
  expiresAt: null,
  error: null,
  ...over,
})

beforeEach(() => {
  vi.spyOn(companyApi, 'dataExports').mockResolvedValue([])
})

afterEach(() => vi.restoreAllMocks())

describe('AccountDataSection', () => {
  it('operador não vê exportar nem encerrar', () => {
    renderAs('operator')
    expect(screen.queryByText('Exportar dados da conta')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Encerrar conta' })).toBeNull()
  })

  it('administrador exporta, mas não encerra', async () => {
    renderAs('admin')
    expect(await screen.findByRole('button', { name: 'Preparar meus dados' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Encerrar conta' })).toBeNull()
  })

  it('pede a exportação e mostra que está preparando', async () => {
    const request = vi.spyOn(companyApi, 'requestDataExport').mockResolvedValue(job())
    const { user } = renderAs('owner')

    await user.click(await screen.findByRole('button', { name: 'Preparar meus dados' }))

    expect(request).toHaveBeenCalled()
    expect(await screen.findByText(/Preparando o arquivo/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Preparar meus dados' })).toBeNull()
  })

  it('pronto: mostra o prazo e baixa o arquivo', async () => {
    vi.spyOn(companyApi, 'dataExports').mockResolvedValue([
      job({
        status: 'ready',
        fileName: 'dados-da-conta-2026-12-15.zip',
        size: 13_002_342,
        expiresAt: '2026-12-22T17:31:00.000Z',
      }),
    ])
    const download = vi
      .spyOn(companyApi, 'downloadDataExport')
      .mockResolvedValue({ blob: new Blob(['PK']), fileName: 'dados-da-conta-2026-12-15.zip' })
    const createObjectURL = vi.fn(() => 'blob:x')
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const { user } = renderAs('owner')

    expect(await screen.findByText(/12,4 MB/)).toBeTruthy()
    expect(screen.getByText(/Disponível até 22\/12\/2026 às 14:31/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Baixar arquivo' }))

    expect(download).toHaveBeenCalledWith('e1')
    expect(createObjectURL).toHaveBeenCalled()
    expect(click).toHaveBeenCalled()
  })

  it('falhou: mostra o erro e deixa pedir de novo', async () => {
    vi.spyOn(companyApi, 'dataExports').mockResolvedValue([
      job({ status: 'failed', error: 'Não foi possível gerar o arquivo. Peça de novo.' }),
    ])
    renderAs('owner')
    expect(await screen.findByText('Não foi possível gerar o arquivo. Peça de novo.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Pedir de novo' })).toBeTruthy()
  })

  it('dono só encerra depois de digitar o nome da loja e a senha', async () => {
    const close = vi
      .spyOn(companyApi, 'close')
      .mockResolvedValue({ deletionScheduledAt: '2027-01-14T02:00:00.000Z' })
    const { user, auth } = renderAs('owner')

    await user.click(screen.getByRole('button', { name: 'Encerrar conta' }))
    const confirm = () =>
      screen
        .getAllByRole('button', { name: 'Encerrar conta' })
        .find((b) => b.getAttribute('type') === 'submit') as HTMLButtonElement
    expect(confirm().disabled).toBe(true)

    await user.type(screen.getByLabelText('Nome da loja'), 'loja testes')
    expect(confirm().disabled).toBe(true)
    await user.type(screen.getByLabelText('Sua senha'), 'segredo')
    expect(confirm().disabled).toBe(false)

    await user.click(confirm())
    expect(close).toHaveBeenCalledWith({ password: 'segredo', companyName: 'loja testes' })
    expect(auth.logout).toHaveBeenCalled()
  })

  it('o diálogo diz o que é apagado, o que fica e quando sai tudo', async () => {
    const { user } = renderAs('owner')
    await user.click(screen.getByRole('button', { name: 'Encerrar conta' }))
    expect(screen.getByText(/apagamos usuários, produtos/)).toBeInTheDocument()
    expect(screen.getByText(/razão social, CNPJ\s+e inscrição estadual/)).toBeInTheDocument()
    expect(screen.getByText(/esses dados também são apagados/)).toBeInTheDocument()
    expect(screen.getByText('Você recebe um e-mail com este resumo.')).toBeInTheDocument()
  })

  it('senha errada mostra o erro e não sai da conta', async () => {
    const { ApiError } = await import('@/lib/api')
    vi.spyOn(companyApi, 'close').mockRejectedValue(new ApiError(400, 'Senha incorreta'))
    const { user, auth } = renderAs('owner')

    await user.click(screen.getByRole('button', { name: 'Encerrar conta' }))
    await user.type(screen.getByLabelText('Nome da loja'), 'Loja Testes')
    await user.type(screen.getByLabelText('Sua senha'), 'errada')
    await user.click(
      screen
        .getAllByRole('button', { name: 'Encerrar conta' })
        .find((b) => b.getAttribute('type') === 'submit') as HTMLButtonElement,
    )

    expect(await screen.findByText('Senha incorreta')).toBeTruthy()
    expect(auth.logout).not.toHaveBeenCalled()
  })
})
