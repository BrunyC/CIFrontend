import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert, LoaderCircle } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { PageHeader } from '@/components/page-header'
import { PasswordInput } from '@/components/password-input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/lib/api'
import { authApi, ROLE_LABELS, type Me } from '@/features/auth/auth-api'
import { useAuth } from '@/features/auth/use-auth'

/** Minha conta: nome, e-mail e senha do usuário logado. */
export function AccountPage() {
  const { me } = useAuth()
  if (!me) return null

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        title="Minha conta"
        description={`Seus dados de acesso na ${me.tenant.name}. Perfil: ${ROLE_LABELS[me.user.role]}.`}
      />
      {/* key: recarrega o formulário quando os dados salvos mudam. */}
      <ProfileCard key={`${me.user.name}|${me.user.email}`} me={me} />
      <PasswordCard />
    </div>
  )
}

const profileSchema = z.object({
  name: z.string().trim().min(2, 'O nome deve ter ao menos 2 caracteres').max(120),
  email: z.email('Informe um e-mail válido').trim().toLowerCase(),
  currentPassword: z.string(),
})

type ProfileForm = z.infer<typeof profileSchema>

function ProfileCard({ me }: { me: Me }) {
  const { updateMe } = useAuth()
  const form = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: me.user.name, email: me.user.email, currentPassword: '' },
  })
  const email = useWatch({ control: form.control, name: 'email' })
  const emailChanged = email.trim().toLowerCase() !== me.user.email
  const rootError = form.formState.errors.root?.message

  async function onSubmit(values: ProfileForm) {
    if (emailChanged && !values.currentPassword) {
      form.setError('currentPassword', { message: 'Informe sua senha atual para trocar o e-mail' })
      return
    }
    try {
      const updated = await authApi.updateProfile({
        name: values.name,
        email: values.email,
        ...(emailChanged && { currentPassword: values.currentPassword }),
      })
      updateMe(updated)
      if (emailChanged) {
        toast.success('Dados salvos', {
          description: `Enviamos um link para ${updated.user.email}: abra para confirmar o novo e-mail.`,
        })
      } else {
        toast.success('Dados salvos')
      }
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Não foi possível salvar.'
      if (message === 'Senha atual incorreta') form.setError('currentPassword', { message })
      else if (err instanceof ApiError && err.status === 409) form.setError('email', { message })
      else form.setError('root', { message })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Seus dados</CardTitle>
        <CardDescription>O e-mail é o que você usa para entrar no sistema.</CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <CardContent>
          <FieldGroup>
            {rootError && (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription>{rootError}</AlertDescription>
              </Alert>
            )}
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="account-name">Nome</FieldLabel>
                  <Input
                    {...field}
                    id="account-name"
                    autoComplete="name"
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Controller
              name="email"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="account-email">E-mail</FieldLabel>
                  <Input
                    {...field}
                    id="account-email"
                    type="email"
                    autoComplete="email"
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            {emailChanged && (
              <Controller
                name="currentPassword"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="account-email-password">Senha atual</FieldLabel>
                    <PasswordInput
                      {...field}
                      id="account-email-password"
                      autoComplete="current-password"
                      aria-invalid={fieldState.invalid}
                    />
                    <FieldDescription>
                      Para trocar o e-mail de acesso, confirme sua senha.
                    </FieldDescription>
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            )}
          </FieldGroup>
        </CardContent>
        <CardFooter className="mt-6 justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!form.formState.isDirty || form.formState.isSubmitting}
            onClick={() => form.reset()}
          >
            Descartar
          </Button>
          <Button type="submit" disabled={!form.formState.isDirty || form.formState.isSubmitting}>
            {form.formState.isSubmitting && <LoaderCircle className="animate-spin" />}
            Salvar dados
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Informe sua senha atual'),
    newPassword: z
      .string()
      .min(8, 'A nova senha deve ter ao menos 8 caracteres')
      .max(128, 'A nova senha deve ter no máximo 128 caracteres'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'As senhas não conferem',
  })
  .refine((v) => !v.newPassword || v.newPassword !== v.currentPassword, {
    path: ['newPassword'],
    message: 'A nova senha deve ser diferente da atual',
  })

type PasswordForm = z.infer<typeof passwordSchema>

const EMPTY_PASSWORDS: PasswordForm = { currentPassword: '', newPassword: '', confirmPassword: '' }

function PasswordCard() {
  const form = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
    defaultValues: EMPTY_PASSWORDS,
  })
  const rootError = form.formState.errors.root?.message

  async function onSubmit(values: PasswordForm) {
    try {
      await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      })
      form.reset(EMPTY_PASSWORDS)
      toast.success('Senha alterada', {
        description: 'Você continua conectado aqui; os outros acessos foram encerrados.',
      })
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Não foi possível alterar a senha.'
      if (message === 'Senha atual incorreta') form.setError('currentPassword', { message })
      else form.setError('root', { message })
    }
  }

  const fields = [
    { name: 'currentPassword', label: 'Senha atual', autoComplete: 'current-password' },
    { name: 'newPassword', label: 'Nova senha', autoComplete: 'new-password' },
    { name: 'confirmPassword', label: 'Confirme a nova senha', autoComplete: 'new-password' },
  ] as const

  return (
    <Card>
      <CardHeader>
        <CardTitle>Senha</CardTitle>
        <CardDescription>
          Ao trocar a senha, os acessos em outros navegadores e aparelhos são encerrados.
        </CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <CardContent>
          <FieldGroup>
            {rootError && (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription>{rootError}</AlertDescription>
              </Alert>
            )}
            {fields.map((f) => (
              <Controller
                key={f.name}
                name={f.name}
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={`account-${f.name}`}>{f.label}</FieldLabel>
                    <PasswordInput
                      {...field}
                      id={`account-${f.name}`}
                      autoComplete={f.autoComplete}
                      aria-invalid={fieldState.invalid}
                    />
                    {f.name === 'newPassword' && !fieldState.error && (
                      <FieldDescription>Mínimo de 8 caracteres.</FieldDescription>
                    )}
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            ))}
          </FieldGroup>
        </CardContent>
        <CardFooter className="mt-6 justify-end">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <LoaderCircle className="animate-spin" />}
            Alterar senha
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
