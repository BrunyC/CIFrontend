import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  broadcastLogout,
  onSessionExpired,
  onSessionRenewed,
  refreshAccessToken,
  setAccessToken,
} from '@/lib/api'
import {
  authApi,
  type AcceptInvitationInput,
  type LoginInput,
  type Me,
  type RegisterInput,
} from './auth-api'
import { forgetReturn, rememberReturn } from './return-path'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  status: AuthStatus
  me: Me | null
  login: (input: LoginInput) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  /** Cria a conta pelo convite e já entra. */
  acceptInvitation: (input: AcceptInvitationInput) => Promise<void>
  logout: () => Promise<void>
  /** Atualiza os dados do usuário na sessão (ex.: depois de editar o perfil). */
  updateMe: (me: Me) => void
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [me, setMe] = useState<Me | null>(null)

  const clearSession = useCallback(() => {
    setAccessToken(null)
    setMe(null)
    setStatus('anonymous')
    queryClient.clear()
  }, [queryClient])

  const startSession = useCallback(async (accessToken: string) => {
    setAccessToken(accessToken)
    setMe(await authApi.me())
    setStatus('authenticated')
  }, [])

  // Ao abrir o app, tenta restaurar a sessão pelo cookie de refresh.
  useEffect(() => {
    let active = true
    refreshAccessToken()
      .then(async (token) => {
        if (!active) return
        if (token) await startSession(token)
        else setStatus('anonymous')
      })
      .catch(() => active && clearSession())
    return () => {
      active = false
    }
  }, [startSession, clearSession])

  // Sessão expirou no meio do uso: guarda a tela para voltar a ela depois do
  // login (só se a mesma pessoa entrar de novo).
  const userId = me?.user.id
  useEffect(
    () =>
      onSessionExpired(() => {
        if (userId) rememberReturn(userId, window.location.pathname + window.location.search)
        clearSession()
      }),
    [clearSession, userId],
  )

  // Sessão renovada depois de um 401 (ex.: papel trocado): recarrega o usuário
  // para o menu e as permissões da tela acompanharem o papel novo.
  useEffect(() => {
    let loading = false // evita recarregar em cadeia se o próprio /me renovar a sessão
    return onSessionRenewed(() => {
      if (loading) return
      loading = true
      authApi
        .me()
        .then(setMe)
        .catch(() => undefined)
        .finally(() => (loading = false))
    })
  }, [])

  const login = useCallback(
    async (input: LoginInput) => {
      const { accessToken } = await authApi.login(input)
      await startSession(accessToken)
    },
    [startSession],
  )

  const register = useCallback(
    async (input: RegisterInput) => {
      const { accessToken } = await authApi.register(input)
      await startSession(accessToken)
    },
    [startSession],
  )

  const acceptInvitation = useCallback(
    async (input: AcceptInvitationInput) => {
      const { accessToken } = await authApi.acceptInvitation(input)
      await startSession(accessToken)
    },
    [startSession],
  )

  const logout = useCallback(async () => {
    // Saiu de propósito: o próximo login começa pela Visão geral.
    forgetReturn()
    try {
      await authApi.logout()
    } finally {
      broadcastLogout()
      clearSession()
    }
  }, [clearSession])

  const value = useMemo(
    () => ({ status, me, login, register, acceptInvitation, logout, updateMe: setMe }),
    [status, me, login, register, acceptInvitation, logout],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
