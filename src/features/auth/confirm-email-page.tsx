import { useQuery } from '@tanstack/react-query'
import { CircleCheck, TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { LOGIN_STATE } from './account-recovery'
import { authApi } from './auth-api'
import { useAuth } from './use-auth'

/**
 * Confirmação do e-mail pelo link: /confirmar-email#<token>. Funciona logado
 * ou não; logado, o aviso de e-mail não confirmado some na hora.
 */
export function ConfirmEmailPage() {
  const token = useLocation().hash.slice(1)
  const { status, me, updateMe } = useAuth()
  const query = useQuery({
    queryKey: ['verify-email', token],
    queryFn: () => authApi.verifyEmail(token),
    enabled: token.length > 0,
    retry: false,
    staleTime: Infinity,
  })
  const confirmed = query.data?.email

  // Logado com a conta do link: atualiza o usuário (some o aviso).
  useEffect(() => {
    if (!confirmed || !me || me.user.email !== confirmed || me.user.emailVerified) return
    updateMe({ ...me, user: { ...me.user, emailVerified: true } })
  }, [confirmed, me, updateMe])

  const next =
    status === 'authenticated' ? (
      <Button asChild className="w-full">
        <Link to="/">Ir para o painel</Link>
      </Button>
    ) : (
      <Button asChild className="w-full">
        <Link to="/login" state={LOGIN_STATE}>
          Entrar
        </Link>
      </Button>
    )

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Confirmação de e-mail</h1>
      </div>
      {!token || query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Link de confirmação inválido. Abra o link do e-mail de novo.'}
            {status === 'authenticated' && ' Você pode pedir outro pelo aviso no topo do painel.'}
          </AlertDescription>
        </Alert>
      ) : !confirmed ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <p className="flex items-start gap-2 text-sm">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
          <span>
            E-mail <strong>{confirmed}</strong> confirmado. Obrigado!
          </span>
        </p>
      )}
      {next}
    </div>
  )
}
