import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Info, LoaderCircle, MessageSquare, Send } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { conversationPath, messageProblem } from './conversations'
import { messagesApi, type ContactOption, type ContactOptionId } from './messages-api'
import { conversationKeys } from './use-messages'

/**
 * Botão "Mensagem ao comprador" de uma venda do ML: abre a conversa que já
 * existe ou mostra os motivos que o ML permite para iniciar uma.
 */
export function ContactBuyerButton({ mlUserId, orderId }: { mlUserId: string; orderId: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" size="sm" className="w-full" onClick={() => setOpen(true)}>
        <MessageSquare />
        Mensagem ao comprador
      </Button>
      {open && (
        <ContactBuyerDialog mlUserId={mlUserId} orderId={orderId} onClose={() => setOpen(false)} />
      )}
    </>
  )
}

function ContactBuyerDialog({
  mlUserId,
  orderId,
  onClose,
}: {
  mlUserId: string
  orderId: string
  onClose: () => void
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const contact = useQuery({
    queryKey: ['conversation-contact', mlUserId, orderId],
    queryFn: ({ signal }) => messagesApi.contact(mlUserId, orderId, signal),
    staleTime: 0,
  })
  const [choice, setChoice] = useState<ContactOptionId | null>(null)
  const [text, setText] = useState('')
  const [touched, setTouched] = useState(false)

  const data = contact.data
  const option = data?.options.find((o) => o.id === choice) ?? null
  const maxLength = data?.direct ? data.directMaxLength : (option?.charLimit ?? null)
  const needsText = data?.direct || (option !== null && option.charLimit !== null)
  const problem = needsText && maxLength !== null ? messageProblem(text, maxLength) : null

  const send = useMutation({
    mutationFn: () =>
      messagesApi.startConversation({
        mlUserId,
        orderId,
        ...(data?.direct ? {} : { optionId: choice ?? undefined }),
        ...(needsText ? { text: text.trim() } : {}),
      }),
    onSuccess: ({ conversationId }) => {
      toast.success('Mensagem enviada ao Mercado Livre')
      void queryClient.invalidateQueries({ queryKey: conversationKeys.all })
      onClose()
      void navigate(conversationPath(conversationId))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível enviar a mensagem')
      void contact.refetch()
    },
  })

  function submit() {
    setTouched(true)
    if (send.isPending || problem) return
    if (!data?.direct && !option?.available) return
    send.mutate()
  }

  const canSend = Boolean(data && (data.direct || option?.available))

  return (
    <Dialog open onOpenChange={(next) => !next && !send.isPending && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Mensagem ao comprador</DialogTitle>
          <DialogDescription>
            O Mercado Livre só deixa o vendedor iniciar a conversa por alguns motivos, com poucas
            mensagens. Quando o comprador responder, a conversa continua na aba Mensagens.
          </DialogDescription>
        </DialogHeader>

        {contact.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {contact.error instanceof ApiError
                ? contact.error.message
                : 'Não foi possível consultar o Mercado Livre.'}
            </AlertDescription>
          </Alert>
        ) : !data ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : data.conversationId ? (
          <Alert>
            <Info />
            <AlertDescription>
              Já existe uma conversa nesta venda. Responda por ela na aba Mensagens.
            </AlertDescription>
          </Alert>
        ) : data.problem ? (
          <Alert>
            <Info />
            <AlertDescription>{data.problem}</AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-3">
            {!data.direct && (
              <RadioGroup
                value={choice ?? ''}
                onValueChange={(v) => {
                  setChoice(v as ContactOptionId)
                  setTouched(false)
                }}
                className="gap-2"
              >
                {data.options.map((o) => (
                  <OptionItem key={o.id} option={o} />
                ))}
              </RadioGroup>
            )}
            {option?.template && option.templateText && (
              <p className="rounded-md bg-muted/50 px-3 py-2 text-sm">{option.templateText}</p>
            )}
            {option?.template && !option.templateText && (
              <p className="text-sm text-muted-foreground">
                O Mercado Livre envia um texto pronto para este motivo.
              </p>
            )}
            {needsText && maxLength !== null && (
              <div className="space-y-1">
                <Label htmlFor="contact-text">Mensagem</Label>
                <Textarea
                  id="contact-text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={3}
                  maxLength={maxLength}
                  aria-invalid={touched && problem ? true : undefined}
                  disabled={send.isPending}
                />
                <p
                  className={cn(
                    'text-sm',
                    touched && problem ? 'text-destructive' : 'text-muted-foreground',
                  )}
                >
                  {touched && problem
                    ? problem
                    : `${text.trim().length}/${maxLength} · passa por revisão do Mercado Livre`}
                </p>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {data?.conversationId ? (
            <Button
              onClick={() => {
                onClose()
                void navigate(conversationPath(data.conversationId as string))
              }}
            >
              Abrir conversa
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={onClose} disabled={send.isPending}>
                Fechar
              </Button>
              {data && !data.problem && (
                <Button onClick={submit} disabled={send.isPending || !canSend}>
                  {send.isPending ? <LoaderCircle className="animate-spin" /> : <Send />}
                  Enviar
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function OptionItem({ option: o }: { option: ContactOption }) {
  const id = `contact-${o.id}`
  return (
    <Label
      htmlFor={id}
      className={cn(
        'flex items-start gap-3 rounded-lg border bg-card p-3 transition-colors has-data-[state=checked]:border-primary has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-primary',
        o.available ? 'cursor-pointer hover:bg-accent' : 'cursor-not-allowed opacity-60',
      )}
    >
      <RadioGroupItem value={o.id} id={id} disabled={!o.available} className="mt-0.5" />
      <span className="space-y-0.5">
        <span className="block font-medium">{o.label}</span>
        <span className="block text-sm font-normal text-muted-foreground">
          {!o.available
            ? 'Indisponível agora nesta venda'
            : o.capAvailable === null
              ? o.template
                ? 'Mensagem pronta do Mercado Livre'
                : 'Texto livre'
              : `${o.capAvailable === 1 ? '1 mensagem disponível' : `${o.capAvailable} mensagens disponíveis`}${o.template ? ' · mensagem pronta' : ''}`}
        </span>
      </span>
    </Label>
  )
}
