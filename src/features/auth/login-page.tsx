import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert, LoaderCircle } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { PasswordInput } from '@/components/password-input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/lib/api'
import { REGISTRATION_ENABLED } from './registration'
import { useAuth } from './use-auth'

const loginSchema = z.object({
  email: z.email('Informe um e-mail válido').trim().toLowerCase(),
  password: z.string().min(1, 'Informe sua senha'),
})

type LoginForm = z.infer<typeof loginSchema>

/**
 * Formulário de login (na caixa da página inicial). `onRegister` troca para o
 * cadastro (ou para o "Quero conhecer" enquanto o cadastro está fechado).
 */
export function LoginPage({
  onForgotPassword,
  onRegister,
}: {
  onForgotPassword: (email: string) => void
  onRegister: () => void
}) {
  const { login } = useAuth()
  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  const rootError = form.formState.errors.root?.message
  const typedEmail = useWatch({ control: form.control, name: 'email' })

  async function onSubmit(values: LoginForm) {
    try {
      await login(values)
      // O redirecionamento acontece no GuestOnly quando a sessão é criada.
    } catch (err) {
      form.setError('root', {
        message: err instanceof ApiError ? err.message : 'Não foi possível entrar.',
      })
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Entrar</h1>
        <p className="text-sm text-muted-foreground">Acesse o painel da sua loja</p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          {rootError && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>{rootError}</AlertDescription>
            </Alert>
          )}

          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="email">E-mail</FieldLabel>
                <Input
                  {...field}
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="voce@sualoja.com"
                  aria-invalid={fieldState.invalid}
                  autoFocus
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          <Controller
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel htmlFor="password">Senha</FieldLabel>
                  <button
                    type="button"
                    onClick={() => onForgotPassword(typedEmail.trim())}
                    className="text-sm text-primary underline-offset-4 hover:underline"
                  >
                    Esqueci minha senha
                  </button>
                </div>
                <PasswordInput
                  {...field}
                  id="password"
                  autoComplete="current-password"
                  aria-invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <LoaderCircle className="animate-spin" />}
            Entrar
          </Button>
        </FieldGroup>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Ainda não tem conta?{' '}
        <button
          type="button"
          onClick={onRegister}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {REGISTRATION_ENABLED ? 'Cadastre sua loja' : 'Quero conhecer a plataforma'}
        </button>
      </p>
    </div>
  )
}
