// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { AuthContextValue } from './auth-context'
import { fakeAuth, renderWithAuth } from '@/test/render'
import { LandingPage } from './landing-page'
import { GuestOnly, RequireAuth } from './route-guards'

function renderAt(path: string, auth: AuthContextValue = fakeAuth()) {
  const router = createMemoryRouter(
    [
      {
        element: <RequireAuth />,
        children: [
          { index: true, element: <p>Visão geral</p> },
          { path: 'pedidos', element: <p>Pedidos</p> },
        ],
      },
      { element: <GuestOnly />, children: [{ path: 'login', element: <LandingPage /> }] },
    ],
    { initialEntries: [path] },
  )
  return { router, ...renderWithAuth(<RouterProvider router={router} />, auth) }
}

describe('RequireAuth', () => {
  it('sem sessão, o endereço raiz mostra a página inicial sem abrir o login', () => {
    const { router } = renderAt('/')

    expect(router.state.location.pathname).toBe('/')
    expect(screen.getAllByRole('button', { name: 'Entrar' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('sem sessão, uma tela interna leva ao /login com a caixa de login aberta', async () => {
    const { router } = renderAt('/pedidos')

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('com sessão, o endereço raiz mostra a Visão geral', () => {
    renderAt('/', fakeAuth({ status: 'authenticated' }))

    expect(screen.getByText('Visão geral')).toBeInTheDocument()
  })
})
