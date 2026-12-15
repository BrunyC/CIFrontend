import { useQuery } from '@tanstack/react-query'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  LoaderCircle,
  Paperclip,
  ShieldAlert,
  TriangleAlert,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { EmptyState } from '@/components/empty-state'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { timeAgo } from '@/features/integrations/integrations-api'
import { ordersApi } from '@/features/orders/orders-api'
import { useChannelAccounts } from '@/features/orders/use-channel-accounts'
import { AccountSelect } from './account-select'
import {
  claimActionLabel,
  claimMeliUrl,
  claimOutcome,
  claimStageLabel,
  closeReasonLabel,
  claimTypeLabel,
  dueLabel,
  dueTone,
  expectedResolutionLabel,
  messageReceiver,
  proposalLabel,
  isSellerTurn,
  receiverRoleLabel,
  responsibleLabel,
  sellerActionsTitle,
  senderRoleLabel,
  type DueTone,
} from './claims'
import { messagesApi, type ClaimFilter, type ClaimSituation, type ClaimView } from './messages-api'
import { ClaimActions, ClaimReplyForm } from './claim-actions'
import { fileSize } from './conversations'
import { downloadBase64 } from '@/features/shipping/shipping'
import { useClaim, useClaims, useClaimsSummary } from './use-messages'

const FILTERS: Array<{ param: string; value: ClaimFilter; label: string }> = [
  { param: 'abertas', value: 'open', label: 'Abertas' },
  { param: 'encerradas', value: 'closed', label: 'Encerradas' },
  { param: 'todas', value: 'all', label: 'Todas' },
]

const PAGE_SIZE = 20

const DUE_TONES: Record<DueTone, string> = {
  ok: 'text-muted-foreground',
  soon: 'text-warning-foreground font-medium',
  late: 'text-destructive font-medium',
}

/**
 * Aba Reclamações: reclamações e mediações do Mercado Livre. Por enquanto só
 * acompanha; responder, reembolsar e enviar provas é no próprio ML.
 */
export function ClaimsPanel() {
  const [params, setParams] = useSearchParams()
  const filter = FILTERS.find((f) => f.param === params.get('filtro')) ?? FILTERS[0]
  const account = params.get('conta') ?? undefined
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const accounts = useChannelAccounts()
  const query = useClaims({ filter: filter.value, mlUserId: account, page, pageSize: PAGE_SIZE })
  const summary = useClaimsSummary()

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
  const open = summary.data?.open

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Tabs
          value={filter.param}
          onValueChange={(v) => updateParams({ filtro: v === FILTERS[0].param ? null : v })}
        >
          <TabsList>
            {FILTERS.map((f) => (
              <TabsTrigger key={f.param} value={f.param}>
                {f.label}
                {f.value === 'open' && open !== undefined && ` (${open})`}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {showAccount && (
          <AccountSelect
            id="claims-account"
            value={account}
            accounts={accounts.meli}
            onChange={(v) => updateParams({ conta: v })}
          />
        )}
      </div>

      {query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar as reclamações.'}
          </AlertDescription>
        </Alert>
      ) : query.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title={
            filter.value === 'open' ? 'Nenhuma reclamação aberta' : 'Nenhuma reclamação por aqui'
          }
        >
          {filter.value === 'open'
            ? 'Quando um comprador abrir uma reclamação no Mercado Livre, ela aparece aqui.'
            : 'As reclamações e mediações das suas vendas no Mercado Livre aparecem aqui.'}
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {items.map((c) => (
            <ClaimCard
              key={c.id}
              claim={c}
              accountName={showAccount ? accounts.name('mercadolivre', c.mlUserId) : null}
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

function ClaimCard({ claim: c, accountName }: { claim: ClaimView; accountName: string | null }) {
  const [expanded, setExpanded] = useState(false)
  const now = new Date()
  const opened = c.status === 'opened'
  const outcome = claimOutcome(c)
  const stage = claimStageLabel(c.stage)
  const order = useQuery({
    queryKey: ['orders', 'by-channel', c.orderId],
    queryFn: ({ signal }) => ordersApi.list({ search: c.orderId ?? '', pageSize: 1 }, signal),
    enabled: c.orderId !== null,
    staleTime: 5 * 60_000,
  })
  const platformOrder = order.data?.items[0] ?? null

  return (
    <Card className="py-0">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-medium">{c.reasonText ?? claimTypeLabel(c.type)}</span>
              {opened ? (
                <Badge variant={c.stage === 'dispute' ? 'destructive' : 'secondary'}>
                  {stage || 'Aberta'}
                </Badge>
              ) : (
                <Badge variant="outline" className="text-muted-foreground">
                  {outcome}
                </Badge>
              )}
              {c.hasReturn && <Badge variant="outline">Com devolução</Badge>}
            </div>
            <div className="text-sm text-muted-foreground">
              {platformOrder ? (
                <Link to={`/pedidos/${platformOrder.id}`} className="hover:underline">
                  Pedido #{platformOrder.number}
                </Link>
              ) : (
                c.orderId && `Venda ${c.orderId}`
              )}
              {c.orderId && ' · '}
              {[claimTypeLabel(c.type), `nº ${c.claimId}`, accountName].filter(Boolean).join(' · ')}
            </div>
          </div>
          <time
            dateTime={c.dateCreated}
            title={new Date(c.dateCreated).toLocaleString('pt-BR')}
            className="shrink-0 text-sm text-muted-foreground"
          >
            {timeAgo(c.dateCreated, now)}
          </time>
        </div>

        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {c.expectedResolution && (
            <div className="flex gap-1">
              <dt className="text-muted-foreground">Comprador pede:</dt>
              <dd>{expectedResolutionLabel(c.expectedResolution)}</dd>
            </div>
          )}
          {!opened && c.resolution?.reason && (
            <div className="flex gap-1">
              <dt className="text-muted-foreground">Como terminou:</dt>
              <dd>{closeReasonLabel(c.resolution.reason)}</dd>
            </div>
          )}
          {opened && c.affectsReputation !== null && (
            <div className="flex gap-1">
              <dt className="text-muted-foreground">Reputação:</dt>
              <dd>
                {c.affectsReputation
                  ? 'pode ser afetada'
                  : c.reputationDueDate
                    ? `não é afetada se resolver até ${dueLabel(c.reputationDueDate)}`
                    : 'não é afetada'}
              </dd>
            </div>
          )}
        </dl>

        {opened && c.situation && <SituationNote situation={c.situation} now={now} />}

        {opened && c.sellerActions.length > 0 && (
          <div className="space-y-1 rounded-md bg-muted/50 px-3 py-2 text-sm">
            <div className="font-medium">{sellerActionsTitle(c.sellerActions)}</div>
            <ul className="space-y-0.5">
              {c.sellerActions.map((a) => (
                <li key={a.action} className="flex flex-wrap items-center gap-x-2">
                  <span>
                    {claimActionLabel(a.action)}
                    {a.mandatory && ' (obrigatório)'}
                  </span>
                  {a.dueDate && (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1',
                        DUE_TONES[dueTone(a.dueDate, now)],
                      )}
                    >
                      <Clock className="size-3.5" aria-hidden />
                      até {dueLabel(a.dueDate)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {c.proposals.length > 0 && (
          <ul className="space-y-0.5 text-sm text-muted-foreground">
            {c.proposals.slice(-3).map((p, i) => (
              <li key={`${p.role}-${p.resolution}-${i}`}>{proposalLabel(p)}</li>
            ))}
          </ul>
        )}

        {opened && <ClaimActions claim={c} />}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
          >
            {expanded ? <ChevronUp /> : <ChevronDown />}
            {expanded
              ? 'Esconder mensagens'
              : messageReceiver(c)
                ? 'Mensagens e resposta'
                : 'Ver mensagens'}
          </Button>
          {opened && (
            <Button variant="outline" size="sm" className="ml-auto" asChild>
              <a href={claimMeliUrl(c)} target="_blank" rel="noreferrer noopener">
                Abrir no Mercado Livre
                <ExternalLink />
              </a>
            </Button>
          )}
        </div>

        {expanded && <ClaimConversation claim={c} />}
      </CardContent>
    </Card>
  )
}

/** O que o ML diz da reclamação agora (vem do próprio ML, em texto livre). */
function SituationNote({ situation: s, now }: { situation: ClaimSituation; now: Date }) {
  return (
    <div className="space-y-0.5 rounded-md border px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-x-2">
        {s.title && <span className="font-medium">{s.title}</span>}
        {s.actionResponsible && (
          <Badge variant={isSellerTurn(s.actionResponsible) ? 'destructive' : 'secondary'}>
            {responsibleLabel(s.actionResponsible)}
          </Badge>
        )}
        {s.dueDate && (
          <span
            className={cn('inline-flex items-center gap-1', DUE_TONES[dueTone(s.dueDate, now)])}
          >
            <Clock className="size-3.5" aria-hidden />
            até {dueLabel(s.dueDate)}
          </span>
        )}
      </div>
      {s.problem && <p className="text-muted-foreground">Problema: {s.problem}</p>}
      {s.description && <p>{s.description}</p>}
    </div>
  )
}

function ClaimConversation({ claim }: { claim: ClaimView }) {
  const query = useClaim(claim.id)
  const [downloading, setDownloading] = useState<string | null>(null)

  async function download(filename: string) {
    setDownloading(filename)
    try {
      downloadBase64(await messagesApi.claimAttachment(claim.id, filename))
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível baixar o anexo')
    } finally {
      setDownloading(null)
    }
  }

  if (query.isError) {
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertDescription>
          {query.error instanceof ApiError
            ? query.error.message
            : 'Não foi possível carregar as mensagens.'}
        </AlertDescription>
      </Alert>
    )
  }
  if (!query.data) return <Skeleton className="h-20 w-full" />
  const { messages, sellerLog } = query.data
  return (
    <div className="space-y-3">
      {messages.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma mensagem nesta reclamação.</p>
      ) : (
        <ol className="space-y-2">
          {messages.map((m, i) => (
            <li
              key={`${m.date}-${i}`}
              className={cn(
                'space-y-1 rounded-md px-3 py-2',
                m.senderRole === 'respondent'
                  ? 'border-l-2 border-primary/40'
                  : m.senderRole === 'mediator'
                    ? 'bg-warning/20'
                    : 'bg-muted/50',
              )}
            >
              <div className="text-xs text-muted-foreground">
                {senderRoleLabel(m.senderRole)}
                {m.receiverRole && ` → ${receiverRoleLabel(m.receiverRole)}`} ·{' '}
                {new Date(m.date).toLocaleString('pt-BR')}
              </div>
              {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
              {m.files.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {m.files.map((file) => (
                    <Button
                      key={file.filename}
                      variant="outline"
                      size="sm"
                      className="max-w-full"
                      disabled={downloading !== null}
                      onClick={() => void download(file.filename)}
                    >
                      {downloading === file.filename ? (
                        <LoaderCircle className="animate-spin" />
                      ) : (
                        <Paperclip />
                      )}
                      <span className="truncate">{file.name}</span>
                      {fileSize(file.size) && (
                        <span className="text-muted-foreground">{fileSize(file.size)}</span>
                      )}
                    </Button>
                  ))}
                </div>
              ) : (
                m.attachments > 0 && (
                  <div className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Paperclip className="size-3" aria-hidden />
                    {m.attachments} anexo(s)
                  </div>
                )
              )}
            </li>
          ))}
        </ol>
      )}
      {sellerLog.length > 0 && (
        <ul className="space-y-0.5 text-xs text-muted-foreground">
          {sellerLog.map((e, i) => (
            <li key={`${e.at}-${i}`}>
              Pela plataforma: {claimActionLabel(e.action)}
              {e.detail && ` (${e.detail})`} · {new Date(e.at).toLocaleString('pt-BR')}
            </li>
          ))}
        </ul>
      )}
      <ClaimReplyForm claim={query.data} />
    </div>
  )
}
