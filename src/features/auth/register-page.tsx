import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert, LoaderCircle } from 'lucide-react'
import { Controller, useForm, type FieldPath } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { PasswordInput } from '@/components/password-input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/lib/api'
import { useAuth } from './use-auth'

// Mesmas regras validadas pelo backend (identity).
const registerSchema = z
  .object({
    companyName: z.string().trim().min(2, 'Informe o nome da loja').max(120),
    name: z.string().trim().min(2, 'Informe seu nome').max(120),
    email: z.email('Informe um e-mail válido').trim().toLowerCase().max(254),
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

type RegisterForm = z.infer<typeof registerSchema>

interface TextFieldConfig {
  name: FieldPath<RegisterForm>
  label: string
  type?: string
  autoComplete: string
  placeholder?: string
  description?: string
}

const TEXT_FIELDS: TextFieldConfig[] = [
  {
    name: 'companyName',
    label: 'Nome da loja',
    autoComplete: 'organization',
    placeholder: 'Minha Loja',
  },
  { name: 'name', label: 'Seu nome', autoComplete: 'name', placeholder: 'Maria Silva' },
  {
    name: 'email',
    label: 'E-mail',
    type: 'email',
    autoComplete: 'email',
    placeholder: 'voce@sualoja.com',
    description: 'Você usará este e-mail para entrar.',
  },
]

/** Formulário de cadastro (na caixa da página inicial). `onLogin` troca para o login. */
export function RegisterPage({ onLogin }: { onLogin: () => void }) {
  const { register } = useAuth()
  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { companyName: '', name: '', email: '', password: '', confirmPassword: '' },
  })
  const rootError = form.formState.errors.root?.message

  async function onSubmit(data: RegisterForm) {
    const values = {
      companyName: data.companyName,
      name: data.name,
      email: data.email,
      password: data.password,
    }
    try {
      await register(values)
      toast.success(`Boas-vindas, ${values.name.split(' ')[0]}! Sua conta foi criada.`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        form.setError('email', { message: 'Este e-mail já está cadastrado' }, { shouldFocus: true })
        return
      }
      form.setError('root', {
        message:
          err instanceof ApiError ? err.messages.join(' ') : 'Não foi possível criar a conta.',
      })
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Cadastre sua loja</h1>
        <p className="text-sm text-muted-foreground">
          Comece a gerenciar todos os seus canais de venda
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

          {TEXT_FIELDS.map((config, index) => (
            <Controller
              key={config.name}
              name={config.name}
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={config.name}>{config.label}</FieldLabel>
                  <Input
                    {...field}
                    id={config.name}
                    type={config.type ?? 'text'}
                    autoComplete={config.autoComplete}
                    placeholder={config.placeholder}
                    aria-invalid={fieldState.invalid}
                    autoFocus={index === 0}
                  />
                  {config.description && !fieldState.invalid && (
                    <FieldDescription>{config.description}</FieldDescription>
                  )}
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          ))}

          <Controller
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="password">Senha</FieldLabel>
                <PasswordInput
                  {...field}
                  id="password"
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
                <FieldLabel htmlFor="confirmPassword">Confirme a senha</FieldLabel>
                <PasswordInput
                  {...field}
                  id="confirmPassword"
                  autoComplete="new-password"
                  aria-invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <LoaderCircle className="animate-spin" />}
            Criar conta
          </Button>
        </FieldGroup>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        Ao criar a conta, você concorda com os{' '}
        <a href="/termos" target="_blank" className="text-primary underline underline-offset-4">
          Termos de uso
        </a>{' '}
        e a{' '}
        <a
          href="/privacidade"
          target="_blank"
          className="text-primary underline underline-offset-4"
        >
          Política de privacidade
        </a>
        .
      </p>

      <p className="text-center text-sm text-muted-foreground">
        Já tem conta?{' '}
        <button
          type="button"
          onClick={onLogin}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Entrar
        </button>
      </p>
    </div>
  )
}
