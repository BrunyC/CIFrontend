import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { CircleAlert, LoaderCircle, LogOut, TriangleAlert } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { PasswordInput } from '@/components/password-input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { LOGIN_STATE } from './account-recovery'
import { authApi, ROLE_LABELS, type InvitationPreview } from './auth-api'
import { useAuth } from './use-auth'

const acceptSchema = z
  .object({
    name: z.string().trim().min(2, 'Informe seu nome').max(120),
    password: z
      .string()
      .min(8, 'A senha deve ter pelo menos 8 caracteres')
      .max(128, 'A senha deve ter no máximo 128 caracteres'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'As senhas não coincidem',
  })

type AcceptForm = z.infer<typeof acceptSchema>

/**
 * Aceite do convite (na caixa da página inicial): o link é /convite#<token>.
 * O token fica no fragmento, que o navegador não envia ao servidor (não
 * aparece em logs).
 */
export function AcceptInvitationPage() {
  const { status, me, logout } = useAuth()
  const token = useLocation().hash.slice(1)

  if (status === 'loading') return <Skeleton className="h-80 w-full" />

  if (status === 'authenticated' && me) {
    return (
      <div className="space-y-6">
        <Title />
        <Alert>
          <TriangleAlert />
          <AlertDescription>
            Você está conectado como {me.user.email}. Para aceitar o convite com outro e-mail, saia
            desta conta primeiro.
          </AlertDescription>
        </Alert>
        <div className="flex flex-col gap-2">
          <Button onClick={() => void logout()}>
            <LogOut />
            Sair e continuar
          </Button>
          <Button variant="outline" asChild>
            <Link to="/">Voltar ao sistema</Link>
          </Button>
        </div>
      </div>
    )
  }

  return <InvitationForm token={token} />
}

function Title({ preview }: { preview?: InvitationPreview }) {
  return (
    <div className="space-y-1.5 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">
        {preview ? `Convite para ${preview.companyName}` : 'Convite'}
      </h1>
      {preview && (
        <p className="text-sm text-muted-foreground">
          Seu acesso será de {ROLE_LABELS[preview.role].toLowerCase()}. Crie sua senha para começar.
        </p>
      )}
    </div>
  )
}

function InvitationForm({ token }: { token: string }) {
  const { acceptInvitation } = useAuth()
  const navigate = useNavigate()
  const query = useQuery({
    queryKey: ['invitation', token],
    queryFn: () => authApi.lookupInvitation(token),
    enabled: token.length > 0,
    retry: false,
    staleTime: Infinity,
  })
  const form = useForm<AcceptForm>({
    resolver: zodResolver(acceptSchema),
    defaultValues: { name: '', password: '', confirmPassword: '' },
  })
  const rootError = form.formState.errors.root?.message

  if (!token || query.isError) {
    return (
      <div className="space-y-6">
        <Title />
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>
            {query.error instanceof ApiError && query.error.status !== 404
              ? query.error.message
              : 'Este convite não vale mais: ele expirou, foi cancelado ou já foi usado. Peça um novo link a quem convidou você.'}
          </AlertDescription>
        </Alert>
        <p className="text-center text-sm text-muted-foreground">
          Já tem conta?{' '}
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

  if (!query.data) return <Skeleton className="h-80 w-full" />
  const preview = query.data

  async function onSubmit(data: AcceptForm) {
    try {
      await acceptInvitation({ token, name: data.name, password: data.password })
      toast.success(`Boas-vindas, ${data.name.split(' ')[0]}!`)
      navigate('/', { replace: true })
    } catch (err) {
      form.setError('root', {
        message: err instanceof ApiError ? err.message : 'Não foi possível aceitar o convite.',
      })
    }
  }

  return (
    <div className="space-y-6">
      <Title preview={preview} />
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          {rootError && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>{rootError}</AlertDescription>
            </Alert>
          )}
          <Field>
            <FieldLabel htmlFor="invite-email">E-mail</FieldLabel>
            <Input id="invite-email" value={preview.email} readOnly disabled />
            <FieldDescription>Você usará este e-mail para entrar.</FieldDescription>
          </Field>
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="invite-name">Seu nome</FieldLabel>
                <Input
                  {...field}
                  id="invite-name"
                  autoComplete="name"
                  autoFocus
                  aria-invalid={fieldState.invalid}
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
                <FieldLabel htmlFor="invite-password">Senha</FieldLabel>
                <PasswordInput
                  {...field}
                  id="invite-password"
                  autoComplete="new-password"
                  aria-invalid={fieldState.invalid}
                />
                {!fieldState.invalid && (
                  <FieldDescription>Mínimo de 8 caracteres.</FieldDescription>
                )}
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            name="confirmPassword"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="invite-confirm">Confirme a senha</FieldLabel>
                <PasswordInput
                  {...field}
                  id="invite-confirm"
                  autoComplete="new-password"
                  aria-invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <LoaderCircle className="animate-spin" />}
            Criar conta e entrar
          </Button>
        </FieldGroup>
      </form>
    </div>
  )
}
