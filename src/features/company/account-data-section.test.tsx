// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { UserRole } from '@/features/auth/auth-api'
import { fakeAuth, renderWithAuth } from '@/test/render'
import { AccountDataSection } from './account-data-section'
import { companyApi } from './company-api'

function renderAs(role: UserRole) {
  const auth = fakeAuth({
    status: 'authenticated',
    me: {
      user: { id: 'u', name: 'Dona', email: 'dona@loja.test', role },
      tenant: { id: 't', name: 'Loja Testes' },
    },
  })
  return renderWithAuth(
    <MemoryRouter>
      <AccountDataSection companyName="Loja Testes" />
    </MemoryRouter>,
    auth,
  )
}

afterEach(() => vi.restoreAllMocks())

describe('AccountDataSection', () => {
  it('operador não vê exportar nem encerrar', () => {
    renderAs('operator')
    expect(screen.queryByText('Exportar dados da conta')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Encerrar conta' })).toBeNull()
  })

  it('administrador exporta, mas não encerra', () => {
    renderAs('admin')
    expect(screen.getByRole('button', { name: 'Baixar meus dados' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Encerrar conta' })).toBeNull()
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
