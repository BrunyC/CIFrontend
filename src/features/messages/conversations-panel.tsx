import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Lock,
  LoaderCircle,
  MessagesSquare,
  Paperclip,
  Send,
  TriangleAlert,
} from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { EmptyState } from '@/components/empty-state'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { timeAgo } from '@/features/integrations/integrations-api'
import { ordersApi } from '@/features/orders/orders-api'
import { useChannelAccounts } from '@/features/orders/use-channel-accounts'
import { downloadBase64 } from '@/features/shipping/shipping'
import { AccountSelect } from './account-select'
import { dayLabel, fileSize, messageProblem, messageStatusLabel } from './conversations'
import {
  messagesApi,
  type Conversation,
  type ConversationFilter,
  type ConversationMessage,
  type ConversationSummary,
} from './messages-api'
import { conversationKeys, useConversation, useConversations } from './use-messages'

const FILTERS: Array<{ param: string; value: ConversationFilter; label: string }> = [
  { param: 'todas', value: 'all', label: 'Todas' },
  { param: 'nao-lidas', value: 'unread', label: 'Não lidas' },
]

const PAGE_SIZE = 20

/** Aba Pós-venda: conversas com quem comprou, uma por venda. */
export function ConversationsPanel() {
  const [params, setParams] = useSearchParams()
  const filter = FILTERS.find((f) => f.param === params.get('filtro')) ?? FILTERS[0]
  const account = params.get('conta') ?? undefined
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const selected = params.get('conversa')
  const accounts = useChannelAccounts()
  const query = useConversations({
    filter: filter.value,
    mlUserId: account,
    page,
    pageSize: PAGE_SIZE,
  })

  function updateParams(changes: Record<string, string | null>) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value === null) next.delete(key)
          else next.set(key, value)
        }
        if (!('pagina' in changes) && !('conversa' in changes)) next.delete('pagina')
        return next
      },
      { replace: true },
    )
  }

  const items = query.data?.items ?? []
  const totalPages = query.data ? Math.max(1, Math.ceil(query.data.total / PAGE_SIZE)) : 1
  const showAccount = accounts.meli.length > 1

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Tabs
          value={filter.param}
          onValueChange={(v) =>
            updateParams({ filtro: v === FILTERS[0].param ? null : v, conversa: null })
          }
        >
          <TabsList>
            {FILTERS.map((f) => (
              <TabsTrigger key={f.param} value={f.param}>
                {f.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {showAccount && (
          <AccountSelect
            id="conversations-account"
            value={account}
            accounts={accounts.meli}
            onChange={(v) => updateParams({ conta: v, conversa: null })}
          />
        )}
      </div>

      {query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar as conversas.'}
          </AlertDescription>
        </Alert>
      ) : query.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : items.length === 0 && !selected ? (
        <EmptyState
          icon={MessagesSquare}
          title={
            filter.value === 'unread' ? 'Nenhuma conversa não lida' : 'Nenhuma conversa por aqui'
          }
        >
          Quando um comprador mandar mensagem sobre uma venda, a conversa aparece aqui. O Mercado
          Livre só deixa o vendedor responder: quem começa é o comprador.
        </EmptyState>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <div className={cn('space-y-2', selected && 'hidden lg:block')}>
            {items.map((c) => (
              <ConversationItem
                key={c.id}
                conversation={c}
                active={c.id === selected}
                accountName={showAccount ? accounts.name('mercadolivre', c.mlUserId) : null}
                onSelect={() => updateParams({ conversa: c.id })}
              />
            ))}
            {totalPages > 1 && (
              <div className="flex items-center justify-end gap-2 pt-1 text-sm text-muted-foreground">
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={page <= 1}
                  onClick={() => updateParams({ pagina: String(page - 1) })}
                  aria-label="Página anterior"
                >
                  <ChevronLeft />
                </Button>
                <span>
                  {page} de {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={page >= totalPages}
                  onClick={() => updateParams({ pagina: String(page + 1) })}
                  aria-label="Próxima página"
                >
                  <ChevronRight />
                </Button>
              </div>
            )}
          </div>
          {selected ? (
            <ConversationDetail
              key={selected}
              id={selected}
              onBack={() => updateParams({ conversa: null })}
            />
          ) : (
            <Card className="hidden lg:flex">
              <CardContent className="flex flex-1 items-center justify-center py-14 text-sm text-muted-foreground">
                Escolha uma conversa para ler e responder.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}

function ConversationItem({
  conversation: c,
  active,
  accountName,
  onSelect,
}: {
  conversation: ConversationSummary
  active: boolean
  accountName: string | null
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'w-full rounded-lg border bg-card px-3 py-2.5 text-left transition-colors hover:bg-accent',
        active && 'border-primary/50 bg-accent',
      )}
    >
      <div className="flex items-center gap-2">
        <span className={cn('truncate text-sm', c.unread > 0 && 'font-semibold')}>
          Venda {c.packId}
        </span>
        {c.status === 'blocked' && (
          <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-label="Bloqueada" />
        )}
        {c.unread > 0 && (
          <Badge className="ml-auto" aria-label={`${c.unread} não lida(s)`}>
            {c.unread}
          </Badge>
        )}
        {c.unread === 0 && c.lastMessageAt && (
          <span className="ml-auto shrink-0 text-xs text-muted-foreground">
            {timeAgo(c.lastMessageAt, new Date())}
          </span>
        )}
      </div>
      <p
        className={cn(
          'mt-0.5 truncate text-sm',
          c.unread > 0 ? 'text-foreground' : 'text-muted-foreground',
        )}
      >
        {c.lastMessageFromSeller && 'Você: '}
        {c.lastMessageText || 'Anexo'}
      </p>
      {accountName && <p className="text-xs text-muted-foreground">{accountName}</p>}
    </button>
  )
}

function ConversationDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const query = useConversation(id)
  const queryClient = useQueryClient()
  const marked = useRef(false)
  const bottom = useRef<HTMLDivElement>(null)
  const accounts = useChannelAccounts()

  const markRead = useMutation({
    mutationFn: () => messagesApi.markRead(id),
    onSuccess: (data) => {
      queryClient.setQueryData(conversationKeys.detail(id), data)
      void queryClient.invalidateQueries({ queryKey: conversationKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: conversationKeys.summary() })
    },
  })

  const conversation = query.data
  // Abrir a conversa é ler: marca no ML (uma vez por abertura).
  useEffect(() => {
    if (conversation && conversation.unread > 0 && !marked.current) {
      marked.current = true
      markRead.mutate()
    }
  }, [conversation, markRead])

  const count = conversation?.messages.length ?? 0
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' })
  }, [count])

  const order = useQuery({
    queryKey: ['orders', 'by-channel', conversation?.packId],
    queryFn: ({ signal }) => ordersApi.list({ search: conversation?.packId, pageSize: 1 }, signal),
    enabled: Boolean(conversation),
    staleTime: 5 * 60_000,
  })
  const platformOrder = order.data?.items[0] ?? null

  if (query.isError) {
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertDescription>
          {query.error instanceof ApiError
            ? query.error.message
            : 'Não foi possível abrir a conversa.'}
        </AlertDescription>
      </Alert>
    )
  }
  if (!conversation) return <Skeleton className="h-96 w-full" />

  const now = new Date()
  const accountName =
    accounts.meli.length > 1 ? accounts.name('mercadolivre', conversation.mlUserId) : null

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-3">
        <Button
          variant="ghost"
          size="icon-sm"
          className="lg:hidden"
          onClick={onBack}
          aria-label="Voltar para as conversas"
        >
          <ArrowLeft />
        </Button>
        <div className="min-w-0">
          <div className="font-medium">
            {platformOrder ? (
              <Link to={`/pedidos/${platformOrder.id}`} className="hover:underline">
                Pedido #{platformOrder.number}
              </Link>
            ) : (
              `Venda ${conversation.packId}`
            )}
            {platformOrder && (
              <span className="font-normal text-muted-foreground">
                {' '}
                · {platformOrder.customerName}
              </span>
            )}
          </div>
          <div className="text-sm text-muted-foreground">
            {[`Venda ${conversation.packId} no Mercado Livre`, accountName]
              .filter(Boolean)
              .join(' · ')}
          </div>
        </div>
      </div>

      <div className="max-h-[60vh] min-h-48 space-y-2 overflow-y-auto px-4 py-4">
        {conversation.messages.map((m, i) => {
          const day = dayLabel(m.createdAt, now)
          const showDay = i === 0 || dayLabel(conversation.messages[i - 1].createdAt, now) !== day
          return (
            <Fragment key={m.messageId}>
              {showDay && (
                <div className="py-1 text-center text-xs text-muted-foreground">{day}</div>
              )}
              <MessageBubble conversationId={id} message={m} />
            </Fragment>
          )
        })}
        <div ref={bottom} />
      </div>

      <div className="border-t px-4 py-3">
        {conversation.status === 'blocked' ? (
          <Alert>
            <Lock />
            <AlertDescription>
              {conversation.blockedReason ?? 'Conversa bloqueada pelo Mercado Livre'}
            </AlertDescription>
          </Alert>
        ) : (
          <Composer conversation={conversation} />
        )}
      </div>
    </Card>
  )
}

function MessageBubble({
  conversationId,
  message: m,
}: {
  conversationId: string
  message: ConversationMessage
}) {
  const [downloading, setDownloading] = useState<string | null>(null)
  const status = messageStatusLabel(m)

  async function download(filename: string) {
    setDownloading(filename)
    try {
      downloadBase64(await messagesApi.attachment(conversationId, filename))
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível baixar o anexo')
    } finally {
      setDownloading(null)
    }
  }

  return (
    <div className={cn('flex', m.fromSeller ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[85%] space-y-1 rounded-lg px-3 py-2',
          m.fromSeller ? 'bg-primary/10' : 'bg-muted',
        )}
      >
        {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
        {m.attachments.map((a) => (
          <Button
            key={a.filename}
            variant="outline"
            size="sm"
            className="max-w-full"
            disabled={downloading !== null}
            onClick={() => void download(a.filename)}
          >
            {downloading === a.filename ? <LoaderCircle className="animate-spin" /> : <Paperclip />}
            <span className="truncate">{a.originalFilename ?? a.filename}</span>
            {fileSize(a.size) && <span className="text-muted-foreground">{fileSize(a.size)}</span>}
          </Button>
        ))}
        <div className="flex flex-wrap items-center justify-end gap-x-2 text-xs text-muted-foreground">
          {status && (
            <span className={m.status === 'pending_review' ? '' : 'text-destructive'}>
              {status}
            </span>
          )}
          <time dateTime={m.createdAt} title={new Date(m.createdAt).toLocaleString('pt-BR')}>
            {new Date(m.createdAt).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </time>
        </div>
      </div>
    </div>
  )
}

function Composer({ conversation }: { conversation: Conversation }) {
  const [text, setText] = useState('')
  const [touched, setTouched] = useState(false)
  const queryClient = useQueryClient()
  const max = conversation.sellerMaxLength
  const send = useMutation({
    mutationFn: (value: string) => messagesApi.sendMessage(conversation.id, value.trim()),
    onSuccess: (data) => {
      queryClient.setQueryData(conversationKeys.detail(conversation.id), data)
      void queryClient.invalidateQueries({ queryKey: conversationKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: conversationKeys.summary() })
      setText('')
      setTouched(false)
      toast.success('Mensagem enviada ao Mercado Livre')
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível enviar a mensagem')
      // Pode ter sido bloqueada: a conversa mostra o motivo atual.
      void queryClient.invalidateQueries({ queryKey: conversationKeys.detail(conversation.id) })
    },
  })
  const problem = messageProblem(text, max)
  const fieldId = `message-${conversation.id}`

  function submit() {
    setTouched(true)
    if (problem || send.isPending) return
    send.mutate(text)
  }

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <Label htmlFor={fieldId} className="sr-only">
        Mensagem
      </Label>
      <Textarea
        id={fieldId}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            submit()
          }
        }}
        placeholder="Escreva a mensagem (Ctrl+Enter envia)"
        rows={2}
        maxLength={max}
        aria-invalid={touched && problem ? true : undefined}
        disabled={send.isPending}
      />
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={cn(
            'text-sm',
            touched && problem ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {touched && problem
            ? problem
            : `${text.trim().length}/${max} · passa por revisão do Mercado Livre`}
        </span>
        <Button type="submit" size="sm" className="ml-auto" disabled={send.isPending}>
          {send.isPending ? <LoaderCircle className="animate-spin" /> : <Send />}
          Enviar
        </Button>
      </div>
    </form>
  )
}
