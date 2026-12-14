// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api'
import { fakeAuth, renderWithAuth } from '@/test/render'
import { LoginPage } from './login-page'

function renderLogin(auth = fakeAuth()) {
  const onForgotPassword = vi.fn()
  const onRegister = vi.fn()
  const result = renderWithAuth(
    <LoginPage onForgotPassword={onForgotPassword} onRegister={onRegister} />,
    auth,
  )
  return { ...result, onForgotPassword, onRegister }
}

describe('LoginPage', () => {
  it('não envia com campos vazios e mostra o que falta', async () => {
    const { user, auth } = renderLogin()
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByText('Informe um e-mail válido')).toBeInTheDocument()
    expect(screen.getByText('Informe sua senha')).toBeInTheDocument()
    expect(auth.login).not.toHaveBeenCalled()
  })

  it('envia o e-mail normalizado (sem espaços, minúsculo)', async () => {
    const { user, auth } = renderLogin()
    await user.type(screen.getByLabelText('E-mail'), '  Maria@Loja.COM ')
    await user.type(screen.getByLabelText('Senha'), 'segredo123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(auth.login).toHaveBeenCalledWith({ email: 'maria@loja.com', password: 'segredo123' })
  })

  it('mostra a mensagem do servidor quando o login falha', async () => {
    const auth = fakeAuth({
      login: vi.fn().mockRejectedValue(new ApiError(401, 'E-mail ou senha inválidos')),
    })
    const { user } = renderLogin(auth)
    await user.type(screen.getByLabelText('E-mail'), 'maria@loja.com')
    await user.type(screen.getByLabelText('Senha'), 'errada')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha inválidos')
  })

  it('"Esqueci minha senha" leva o e-mail já digitado', async () => {
    const { user, onForgotPassword } = renderLogin()
    await user.type(screen.getByLabelText('E-mail'), ' maria@loja.com ')
    await user.click(screen.getByRole('button', { name: 'Esqueci minha senha' }))

    expect(onForgotPassword).toHaveBeenCalledWith('maria@loja.com')
  })

  it('cadastro desativado enquanto a plataforma está em construção', async () => {
    const { user, onRegister } = renderLogin()
    const register = screen.getByRole('button', { name: 'Cadastre sua loja' })
    expect(register).toBeDisabled()

    await user.click(register)
    expect(onRegister).not.toHaveBeenCalled()
  })
})
