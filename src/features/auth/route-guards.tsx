import { LoaderCircle } from 'lucide-react'
import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { LandingPage } from './landing-page'
import { forgetReturn, returnPathFor } from './return-path'
import { useAuth } from './use-auth'

function FullScreenLoader() {
  return (
    <div className="flex min-h-svh items-center justify-center">
      <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-label="Carregando" />
    </div>
  )
}

/** Estado da ida para /login vinda de uma tela que exige login (abre a caixa de login). */
export interface LoginRequiredState {
  loginRequired: true
}

/**
 * Rotas que exigem login. Sem sessão, o endereço raiz (`/`) mostra a página
 * inicial com a caixa de login fechada (quem chega pelo site só quer conhecer);
 * as demais telas redirecionam para /login com a caixa de login aberta. Quem entra começa pela Visão geral; a exceção é a sessão que
 * expirou no meio do uso (volta à mesma tela se a mesma pessoa entrar).
 */
export function RequireAuth() {
  const { status } = useAuth()
  const { pathname } = useLocation()
  // Já dentro do app: a tela guardada foi usada (ou não valia).
  useEffect(() => {
    if (status === 'authenticated') forgetReturn()
  }, [status])

  if (status === 'loading') return <FullScreenLoader />
  if (status === 'anonymous') {
    if (pathname === '/') return <LandingPage />
    return (
      <Navigate to="/login" replace state={{ loginRequired: true } satisfies LoginRequiredState} />
    )
  }
  return <Outlet />
}

/**
 * Rotas só para quem NÃO está logado (login, cadastro). Logado vai para a
 * Visão geral, ou de volta à tela em que a sessão expirou.
 */
export function GuestOnly() {
  const { status, me } = useAuth()

  if (status === 'loading') return <FullScreenLoader />
  if (status === 'authenticated') {
    return <Navigate to={(me && returnPathFor(me.user.id)) || '/'} replace />
  }
  return <Outlet />
}
