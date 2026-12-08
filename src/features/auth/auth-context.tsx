import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { onSessionExpired, refreshAccessToken, setAccessToken } from '@/lib/api'
import { authApi, type LoginInput, type Me, type RegisterInput } from './auth-api'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  status: AuthStatus
  me: Me | null
  login: (input: LoginInput) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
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

  useEffect(() => onSessionExpired(clearSession), [clearSession])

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

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      clearSession()
    }
  }, [clearSession])

  const value = useMemo(
    () => ({ status, me, login, register, logout, updateMe: setMe }),
    [status, me, login, register, logout],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
