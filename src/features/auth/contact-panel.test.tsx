// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api'
import { renderWithAuth } from '@/test/render'
import { ContactPanel } from './contact-panel'
import { leadsApi } from './leads-api'

const create = vi.spyOn(leadsApi, 'create')

describe('ContactPanel ("Quero conhecer")', () => {
  beforeEach(() => {
    create.mockReset()
  })

  it('exige nome e e-mail', async () => {
    const { user } = renderWithAuth(<ContactPanel onClose={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText('Informe seu nome')).toBeInTheDocument()
    expect(create).not.toHaveBeenCalled()
  })

  it('envia só o que foi preenchido e agradece', async () => {
    create.mockResolvedValue(undefined)
    const { user } = renderWithAuth(<ContactPanel onClose={vi.fn()} />)
    await user.type(screen.getByLabelText('Seu nome'), 'Maria Silva')
    await user.type(screen.getByLabelText('E-mail'), 'Maria@Loja.com')
    await user.type(screen.getByLabelText('Nome da loja (opcional)'), 'Loja da Maria')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))

    expect(await screen.findByText('Recebemos seu contato')).toBeInTheDocument()
    expect(create).toHaveBeenCalledWith({
      name: 'Maria Silva',
      email: 'maria@loja.com',
      company: 'Loja da Maria',
    })
  })

  it('mostra o erro da API', async () => {
    create.mockImplementation(async () => {
      throw new ApiError(429, 'Muitas tentativas. Aguarde um minuto.')
    })
    const { user } = renderWithAuth(<ContactPanel onClose={vi.fn()} />)
    await user.type(screen.getByLabelText('Seu nome'), 'Maria Silva')
    await user.type(screen.getByLabelText('E-mail'), 'maria@loja.com')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText('Muitas tentativas. Aguarde um minuto.')).toBeInTheDocument()
  })
})
