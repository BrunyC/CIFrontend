// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api'
import { fakeAuth, renderWithAuth } from '@/test/render'
import { RegisterPage } from './register-page'

async function fillForm(user: UserEvent, confirmPassword = 'senha-forte-1') {
  await user.type(screen.getByLabelText('Nome da loja'), 'Loja da Maria')
  await user.type(screen.getByLabelText('Seu nome'), 'Maria Silva')
  await user.type(screen.getByLabelText('E-mail'), 'Maria@Loja.com')
  await user.type(screen.getByLabelText('Senha'), 'senha-forte-1')
  await user.type(screen.getByLabelText('Confirme a senha'), confirmPassword)
  await user.click(screen.getByRole('button', { name: 'Criar conta' }))
}

describe('RegisterPage', () => {
  it('exige senhas iguais antes de enviar', async () => {
    const { user, auth } = renderWithAuth(<RegisterPage onLogin={vi.fn()} />)
    await fillForm(user, 'outra-senha')

    expect(await screen.findByText('As senhas não coincidem')).toBeInTheDocument()
    expect(auth.register).not.toHaveBeenCalled()
  })

  it('envia os dados sem a confirmação de senha', async () => {
    const { user, auth } = renderWithAuth(<RegisterPage onLogin={vi.fn()} />)
    await fillForm(user)

    expect(auth.register).toHaveBeenCalledWith({
      companyName: 'Loja da Maria',
      name: 'Maria Silva',
      email: 'maria@loja.com',
      password: 'senha-forte-1',
    })
  })

  it('e-mail já cadastrado aparece no próprio campo', async () => {
    const auth = fakeAuth({
      register: vi.fn().mockRejectedValue(new ApiError(409, 'Conflict')),
    })
    const { user } = renderWithAuth(<RegisterPage onLogin={vi.fn()} />, auth)
    await fillForm(user)

    expect(await screen.findByText('Este e-mail já está cadastrado')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toHaveFocus()
    // Só o erro do campo, sem o alerta geral do formulário.
    expect(screen.getAllByRole('alert')).toHaveLength(1)
  })
})
