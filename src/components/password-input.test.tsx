// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PasswordInput } from './password-input'

describe('PasswordInput', () => {
  it('alterna entre mostrar e ocultar a senha', async () => {
    const user = userEvent.setup()
    render(<PasswordInput aria-label="Senha" defaultValue="segredo" />)
    const input = screen.getByLabelText('Senha')
    expect(input).toHaveAttribute('type', 'password')

    await user.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(input).toHaveAttribute('type', 'text')

    await user.click(screen.getByRole('button', { name: 'Ocultar senha' }))
    expect(input).toHaveAttribute('type', 'password')
  })

  it('o botão não entra na ordem do Tab', async () => {
    const user = userEvent.setup()
    render(
      <>
        <PasswordInput aria-label="Senha" />
        <button type="button">Próximo</button>
      </>,
    )
    await user.tab()
    expect(screen.getByLabelText('Senha')).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Próximo' })).toHaveFocus()
  })
})
