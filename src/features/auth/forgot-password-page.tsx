import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert, LoaderCircle, MailCheck } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router'
import { z } from 'zod'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/lib/api'
import { LOGIN_STATE } from './account-recovery'
import { authApi } from './auth-api'

const forgotSchema = z.object({
  email: z.email('Informe um e-mail válido').trim().toLowerCase(),
})

type ForgotForm = z.infer<typeof forgotSchema>

/** "Esqueci minha senha": pede o link de redefinição por e-mail. */
export function ForgotPasswordPage() {
  const typed = (useLocation().state as { email?: string } | null)?.email ?? ''
  const [sentTo, setSentTo] = useState<string | null>(null)
  const form = useForm<ForgotForm>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: typed },
  })
  const rootError = form.formState.errors.root?.message

  async function onSubmit(values: ForgotForm) {
    try {
      await authApi.forgotPassword(values.email)
      setSentTo(values.email)
    } catch (err) {
      form.setError('root', {
        message: err instanceof ApiError ? err.message : 'Não foi possível enviar agora.',
      })
    }
  }

  if (sentTo) {
    return (
      <div className="space-y-6">
        <div className="space-y-1.5 text-center">
          <MailCheck className="mx-auto size-10 text-primary" aria-hidden />
          <h1 className="text-2xl font-semibold tracking-tight">Confira seu e-mail</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Se existir uma conta com <strong className="text-foreground">{sentTo}</strong>, enviamos
          um link para criar uma nova senha. Ele vale por 1 hora. Não chegou? Confira a caixa de
          spam ou peça de novo em um minuto.
        </p>
        <div className="flex flex-col gap-2">
          <Button asChild>
            <Link to="/login" state={LOGIN_STATE}>
              Voltar para o login
            </Link>
          </Button>
          <Button variant="outline" onClick={() => setSentTo(null)}>
            Usar outro e-mail
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Esqueci minha senha</h1>
        <p className="text-sm text-muted-foreground">
          Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.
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
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="forgot-email">E-mail</FieldLabel>
                <Input
                  {...field}
                  id="forgot-email"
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
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <LoaderCircle className="animate-spin" />}
            Enviar link
          </Button>
        </FieldGroup>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Lembrou a senha?{' '}
        <Link
          to="/login"
          state={LOGIN_STATE}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Entrar
        </Link>
      </p>
    </div>
  )
}
