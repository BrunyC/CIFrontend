import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LoaderCircle,
  MessageCircleQuestion,
  RefreshCw,
  Send,
  TriangleAlert,
} from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { timeAgo } from '@/features/integrations/integrations-api'
import { useChannelAccounts } from '@/features/orders/use-channel-accounts'
import { messagesApi, type Question, type QuestionFilter } from './messages-api'
import {
  ANSWER_MAX_LENGTH,
  QUESTION_STATUS_LABELS,
  answerProblem,
  waitTone,
  type WaitTone,
} from './questions'
import { questionKeys, useQuestions, useQuestionsSummary } from './use-questions'

const FILTERS: Array<{ param: string; value: QuestionFilter; label: string }> = [
  { param: 'pendentes', value: 'pending', label: 'Sem resposta' },
  { param: 'respondidas', value: 'answered', label: 'Respondidas' },
  { param: 'todas', value: 'all', label: 'Todas' },
]

const PAGE_SIZE = 20

const WAIT_TONES: Record<WaitTone, string> = {
  ok: 'text-muted-foreground',
  soon: 'text-warning-foreground font-medium',
  late: 'text-destructive font-medium',
}

/** /mensagens: perguntas dos compradores nos anúncios (e, depois, o pós-venda). */
export function MessagesPage() {
  const [params, setParams] = useSearchParams()
  const filter = FILTERS.find((f) => f.param === params.get('filtro')) ?? FILTERS[0]
  const account = params.get('conta') ?? undefined
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const accounts = useChannelAccounts()
  const query = useQuestions({
    filter: filter.value,
    mlUserId: account,
    page,
    pageSize: PAGE_SIZE,
  })
  const summary = useQuestionsSummary()
  const queryClient = useQueryClient()
  const sync = useMutation({
    mutationFn: messagesApi.sync,
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: questionKeys.all })
      toast.success(
        res.unanswered === 0
          ? 'Nenhuma pergunta esperando resposta'
          : res.unanswered === 1
            ? '1 pergunta esperando resposta'
            : `${res.unanswered} perguntas esperando resposta`,
      )
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível atualizar'),
  })

  function updateParams(changes: Record<string, string | null>) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value === null) next.delete(key)
          else next.set(key, value)
        }
        if (!('pagina' in changes)) next.delete('pagina')
        return next
      },
      { replace: true },
    )
  }

  const items = query.data?.items ?? []
  const totalPages = query.data ? Math.max(1, Math.ceil(query.data.total / PAGE_SIZE)) : 1
  const showAccount = accounts.meli.length > 1
  const unanswered = summary.data?.unanswered

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mensagens"
        description="Perguntas dos compradores nos seus anúncios do Mercado Livre. Responder rápido ajuda a vender e conta na reputação."
        actions={
          <Button variant="outline" onClick={() => sync.mutate()} disabled={sync.isPending}>
            {sync.isPending ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
            Atualizar
          </Button>
        }
      />

      <Tabs value="perguntas">
        <TabsList variant="line">
          <TabsTrigger value="perguntas">
            Perguntas
            {unanswered ? <Badge className="ml-1">{unanswered}</Badge> : null}
          </TabsTrigger>
          <TabsTrigger value="pos-venda" disabled title="Em breve">
            Pós-venda <span className="text-xs">(em breve)</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex flex-wrap items-end gap-3">
        <Tabs
          value={filter.param}
          onValueChange={(v) => updateParams({ filtro: v === FILTERS[0].param ? null : v })}
        >
          <TabsList>
            {FILTERS.map((f) => (
              <TabsTrigger key={f.param} value={f.param}>
                {f.label}
                {f.value === 'pending' && unanswered !== undefined && ` (${unanswered})`}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {showAccount && (
          <div className="grid gap-1 sm:ml-auto">
            <Label htmlFor="questions-account" className="text-xs text-muted-foreground">
              Conta
            </Label>
            <Select
              value={account ?? 'todas'}
              onValueChange={(v) => updateParams({ conta: v === 'todas' ? null : v })}
            >
              <SelectTrigger id="questions-account" className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as contas</SelectItem>
                {accounts.meli.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.nickname}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar as perguntas.'}
          </AlertDescription>
        </Alert>
      ) : query.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-36 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={MessageCircleQuestion}
          title={
            filter.value === 'pending'
              ? 'Nenhuma pergunta esperando resposta'
              : 'Nenhuma pergunta por aqui'
          }
        >
          {filter.value === 'pending'
            ? 'Quando um comprador perguntar algo num anúncio, a pergunta aparece aqui na hora.'
            : 'As perguntas dos compradores nos seus anúncios do Mercado Livre aparecem aqui.'}
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {items.map((q) => (
            <QuestionCard
              key={q.id}
              question={q}
              accountName={showAccount ? accounts.name('mercadolivre', q.mlUserId) : null}
            />
          ))}
          {totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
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
                Página {page} de {totalPages}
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
      )}
    </div>
  )
}

function QuestionCard({
  question: q,
  accountName,
}: {
  question: Question
  accountName: string | null
}) {
  const now = new Date()
  const pending = q.status === 'UNANSWERED'
  const title = q.itemTitle ?? q.mlItemId
  return (
    <Card className="py-0">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start gap-3">
          <ProductThumbnail url={q.itemThumbnail} alt={title} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {q.itemPermalink ? (
                <a
                  href={q.itemPermalink}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex min-w-0 items-center gap-1 font-medium hover:underline"
                >
                  <span className="truncate">{title}</span>
                  <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                </a>
              ) : (
                <span className="truncate font-medium">{title}</span>
              )}
              {!pending && (
                <Badge variant="outline" className="text-muted-foreground">
                  {QUESTION_STATUS_LABELS[q.status]}
                </Badge>
              )}
            </div>
            <div className="text-sm text-muted-foreground">
              {[q.mlItemId, accountName].filter(Boolean).join(' · ')}
            </div>
          </div>
          <time
            dateTime={q.dateCreated}
            title={new Date(q.dateCreated).toLocaleString('pt-BR')}
            className={cn(
              'shrink-0 text-sm',
              pending ? WAIT_TONES[waitTone(q.dateCreated, now)] : 'text-muted-foreground',
            )}
          >
            {timeAgo(q.dateCreated, now)}
          </time>
        </div>

        <p className="whitespace-pre-wrap rounded-md bg-muted/50 px-3 py-2">{q.text}</p>

        {q.answer ? (
          <div className="border-l-2 border-primary/40 pl-3">
            <div className="text-xs text-muted-foreground">
              Sua resposta
              {q.answer.dateCreated && ` · ${timeAgo(q.answer.dateCreated, now)}`}
              {!q.answeredHere && ' · pelo Mercado Livre'}
            </div>
            <p className="whitespace-pre-wrap">{q.answer.text}</p>
          </div>
        ) : pending ? (
          <AnswerForm question={q} />
        ) : null}
      </CardContent>
    </Card>
  )
}

function AnswerForm({ question }: { question: Question }) {
  const [text, setText] = useState('')
  const [touched, setTouched] = useState(false)
  const queryClient = useQueryClient()
  const send = useMutation({
    mutationFn: (value: string) => messagesApi.answer(question.id, value.trim()),
    onSuccess: () => {
      toast.success('Resposta enviada ao Mercado Livre')
      setText('')
      setTouched(false)
      void queryClient.invalidateQueries({ queryKey: questionKeys.all })
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível enviar a resposta')
      // Pode ter sido respondida direto no ML: a lista mostra o que vale.
      if (err instanceof ApiError && (err.status === 400 || err.status === 409)) {
        void queryClient.invalidateQueries({ queryKey: questionKeys.all })
      }
    },
  })
  const problem = answerProblem(text)
  const fieldId = `answer-${question.id}`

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
        Resposta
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
        placeholder="Escreva a resposta (Ctrl+Enter envia)"
        rows={2}
        maxLength={ANSWER_MAX_LENGTH}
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
            : `${text.trim().length}/${ANSWER_MAX_LENGTH} · sem e-mail, telefone ou links`}
        </span>
        <Button type="submit" size="sm" className="ml-auto" disabled={send.isPending}>
          {send.isPending ? <LoaderCircle className="animate-spin" /> : <Send />}
          Responder
        </Button>
      </div>
    </form>
  )
}
