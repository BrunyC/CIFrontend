import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { CircleAlert, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { PasswordInput } from '@/components/password-input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { authApi } from './auth-api'
import { LOGIN_STATE, newPasswordSchema, type NewPasswordForm } from './account-recovery'
import { useAuth } from './use-auth'

/**
 * Nova senha pelo link do e-mail: /redefinir-senha#<token>. O token fica no
 * fragmento (não vai ao servidor nem aparece em logs), como no convite.
 */
export function ResetPasswordPage() {
  const token = useLocation().hash.slice(1)
  const query = useQuery({
    queryKey: ['password-reset', token],
    queryFn: () => authApi.lookupPasswordReset(token),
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
              : 'Link de redefinição inválido. Abra o link do e-mail de novo ou peça outro.'}
          </AlertDescription>
        </Alert>
        <Button asChild className="w-full">
          <Link to="/esqueci-senha">Pedir um novo link</Link>
        </Button>
      </div>
    )
  }
  if (!query.data) return <Skeleton className="h-72 w-full" />
  return <ResetForm token={token} email={query.data.email} />
}

function Title() {
  return (
    <div className="space-y-1.5 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Criar nova senha</h1>
    </div>
  )
}

function ResetForm({ token, email }: { token: string; email: string }) {
  const { status, logout } = useAuth()
  const navigate = useNavigate()
  const form = useForm<NewPasswordForm>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })
  const rootError = form.formState.errors.root?.message

  async function onSubmit(values: NewPasswordForm) {
    try {
      await authApi.resetPassword({ token, password: values.password })
      // Todas as sessões da conta foram encerradas, inclusive a deste navegador.
      if (status === 'authenticated') await logout().catch(() => undefined)
      toast.success('Senha alterada', { description: 'Entre com a nova senha.' })
      void navigate('/login', { replace: true, state: LOGIN_STATE })
    } catch (err) {
      form.setError('root', {
        message: err instanceof ApiError ? err.message : 'Não foi possível trocar a senha.',
      })
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Criar nova senha</h1>
        <p className="text-sm text-muted-foreground">
          Para a conta <strong className="text-foreground">{email}</strong>. Ao salvar, você sai de
          todos os aparelhos.
        </p>
      </div>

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
                <FieldLabel htmlFor="reset-password">Nova senha</FieldLabel>
                <PasswordInput
                  {...field}
                  id="reset-password"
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
                <FieldLabel htmlFor="reset-confirm">Repita a nova senha</FieldLabel>
                <PasswordInput
                  {...field}
                  id="reset-confirm"
                  autoComplete="new-password"
                  aria-invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <LoaderCircle className="animate-spin" />}
            Salvar nova senha
          </Button>
        </FieldGroup>
      </form>
    </div>
  )
}
