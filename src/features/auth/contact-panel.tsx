import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm, type FieldPath } from 'react-hook-form'
import { z } from 'zod'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { leadsApi } from './leads-api'

// Mesmos limites validados pelo backend (identity, /leads).
const contactSchema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome').max(120),
  email: z.email('Informe um e-mail válido').trim().toLowerCase().max(254),
  phone: z.string().trim().max(30),
  company: z.string().trim().max(120),
  message: z.string().trim().max(1000, 'Use no máximo 1.000 caracteres'),
  website: z.string().max(200),
})

type ContactForm = z.infer<typeof contactSchema>

interface TextFieldConfig {
  name: FieldPath<ContactForm>
  label: string
  type?: string
  autoComplete: string
  placeholder?: string
}

const TEXT_FIELDS: TextFieldConfig[] = [
  { name: 'name', label: 'Seu nome', autoComplete: 'name', placeholder: 'Maria Silva' },
  {
    name: 'email',
    label: 'E-mail',
    type: 'email',
    autoComplete: 'email',
    placeholder: 'voce@sualoja.com',
  },
  {
    name: 'phone',
    label: 'WhatsApp (opcional)',
    type: 'tel',
    autoComplete: 'tel',
    placeholder: '(11) 91234-5678',
  },
  {
    name: 'company',
    label: 'Nome da loja (opcional)',
    autoComplete: 'organization',
    placeholder: 'Minha Loja',
  },
]

/**
 * "Quero conhecer" (na caixa da página inicial, enquanto o cadastro está
 * fechado): a pessoa deixa o contato e a equipe responde.
 */
export function ContactPanel({ onClose }: { onClose: () => void }) {
  const [sent, setSent] = useState(false)
  const form = useForm<ContactForm>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', email: '', phone: '', company: '', message: '', website: '' },
  })
  const rootError = form.formState.errors.root?.message

  async function onSubmit(data: ContactForm) {
    try {
      await leadsApi.create({
        name: data.name,
        email: data.email,
        ...(data.phone && { phone: data.phone }),
        ...(data.company && { company: data.company }),
        ...(data.message && { message: data.message }),
        ...(data.website && { website: data.website }),
      })
      setSent(true)
    } catch (err) {
      form.setError('root', {
        message:
          err instanceof ApiError ? err.messages.join(' ') : 'Não foi possível enviar agora.',
      })
    }
  }

  if (sent) {
    return (
      <div className="space-y-5 text-center">
        <CircleCheck className="mx-auto size-10 text-success" aria-hidden />
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">Recebemos seu contato</h1>
          <p className="text-sm text-muted-foreground">
            Vamos falar com você pelo e-mail
            {form.getValues('phone') ? ' ou pelo WhatsApp' : ''} informado para mostrar a
            plataforma.
          </p>
        </div>
        <Button className="w-full" onClick={onClose}>
          Voltar para a página
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Quero conhecer</h1>
        <p className="text-sm text-muted-foreground">
          A plataforma está abrindo aos poucos. Deixe seu contato e mostramos como ela funciona para
          a sua loja.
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
                  <FieldLabel htmlFor={`contact-${config.name}`}>{config.label}</FieldLabel>
                  <Input
                    {...field}
                    id={`contact-${config.name}`}
                    type={config.type ?? 'text'}
                    autoComplete={config.autoComplete}
                    placeholder={config.placeholder}
                    aria-invalid={fieldState.invalid}
                    autoFocus={index === 0}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          ))}

          <Controller
            name="message"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="contact-message">
                  Onde você vende e o que precisa (opcional)
                </FieldLabel>
                <Textarea
                  {...field}
                  id="contact-message"
                  rows={3}
                  placeholder="Ex.: vendo no Mercado Livre e na Nuvemshop, uns 300 pedidos por mês"
                  aria-invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          {/* Armadilha para robôs: fora da tela e fora do Tab; pessoas não preenchem. */}
          <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor="contact-website">Site</label>
            <input
              id="contact-website"
              tabIndex={-1}
              autoComplete="off"
              {...form.register('website')}
            />
          </div>

          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <LoaderCircle className="animate-spin" />}
            Enviar
          </Button>
        </FieldGroup>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        Usamos estes dados só para responder o seu contato, como explica a{' '}
        <a
          href="/privacidade"
          target="_blank"
          className="text-primary underline underline-offset-4"
        >
          Política de privacidade
        </a>
        .
      </p>
    </div>
  )
}
