import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { CircleAlert, LoaderCircle, ShieldAlert, TriangleAlert } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { PasswordInput } from '@/components/password-input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { LOGIN_STATE, newPasswordSchema, type NewPasswordForm } from './account-recovery'
import { authApi } from './auth-api'
import { useAuth } from './use-auth'

/**
 * "Não fui eu" do aviso de troca de e-mail: /recuperar-conta#<token>. A conta
 * volta para o e-mail anterior (o que recebeu o aviso) com uma senha nova, e
 * todos os aparelhos são desconectados. O token fica no fragmento.
 */
export function RecoverAccountPage() {
  const token = useLocation().hash.slice(1)
  const query = useQuery({
    queryKey: ['account-recovery', token],
    queryFn: () => authApi.lookupAccountRecovery(token),
    enabled: token.length > 0,
    retry: false,
    staleTime: Infinity,
  })

  if (!token || query.isError) {
    return (
      <div className="space-y-6">
        <Title />
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Link de recuperação inválido. Abra o link do e-mail de novo.'}
          </AlertDescription>
        </Alert>
        <Button asChild className="w-full">
          <Link to="/esqueci-senha">Esqueci minha senha</Link>
        </Button>
      </div>
    )
  }
  if (!query.data) return <Skeleton className="h-72 w-full" />
  return <RecoverForm token={token} email={query.data.email} />
}

function Title() {
  return (
    <div className="space-y-1.5 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Recuperar minha conta</h1>
    </div>
  )
}

function RecoverForm({ token, email }: { token: string; email: string }) {
  const { status, logout } = useAuth()
  const navigate = useNavigate()
  const form = useForm<NewPasswordForm>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })
  const rootError = form.formState.errors.root?.message

  async function onSubmit(values: NewPasswordForm) {
    try {
      const result = await authApi.recoverAccount({ token, password: values.password })
      // Todas as sessões da conta foram encerradas, inclusive a deste navegador.
      if (status === 'authenticated') await logout().catch(() => undefined)
      toast.success('Conta recuperada', {
        description: `Entre com ${result.email} e a nova senha.`,
      })
      void navigate('/login', { replace: true, state: LOGIN_STATE })
    } catch (err) {
      form.setError('root', {
        message: err instanceof ApiError ? err.message : 'Não foi possível recuperar a conta.',
      })
    }
  }

  return (
    <div className="space-y-6">
      <Title />
      <Alert>
        <ShieldAlert />
        <AlertDescription>
          A conta volta para o e-mail <strong className="text-foreground">{email}</strong>, já
          confirmado. Crie uma senha nova: ao salvar, todos os aparelhos são desconectados,
          inclusive o de quem trocou o e-mail.
        </AlertDescription>
      </Alert>

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          {rootError && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>{rootError}</AlertDescription>
            </Alert>
          )}
          {/* Ajuda o gerenciador de senhas a salvar a senha na conta certa. */}
          <input type="email" value={email} autoComplete="username" readOnly hidden />
          <Controller
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="recover-password">Nova senha</FieldLabel>
                <PasswordInput
                  {...field}
                  id="recover-password"
                  autoComplete="new-password"
                  aria-invalid={fieldState.invalid}
                  autoFocus
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            name="confirmPassword"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="recover-confirm">Repita a nova senha</FieldLabel>
                <PasswordInput
                  {...field}
                  id="recover-confirm"
                  autoComplete="new-password"
                  aria-invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <LoaderCircle className="animate-spin" />}
            Recuperar conta
          </Button>
        </FieldGroup>
      </form>
    </div>
  )
}
