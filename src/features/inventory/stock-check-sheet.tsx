import { useEffect, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CircleCheck,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  TriangleAlert,
  Warehouse,
} from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import {
  listingKeys,
  listingsApi,
  type StockCheckItem,
  type StockCheckState,
  type StockCheckStatusView,
  type StockCheckView,
} from '@/features/listings/listings-api'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { shouldAutoStart, stockCheckPercent } from './stock-check'
import { formatQuantity } from './stock-movement'

const timeFormat = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' })
const dayFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' })

/** Ordem na lista: o que pede ação primeiro. */
const STATE_ORDER: Record<StockCheckState, number> = {
  divergent: 0,
  unavailable: 1,
  fulfillment: 2,
  ok: 3,
}

const STATE_LABELS: Record<StockCheckState, string> = {
  ok: 'Igual',
  divergent: 'Diferente',
  fulfillment: 'Full',
  unavailable: 'Não lido',
}

interface StockCheckSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Conferência do estoque com o Mercado Livre: a quantidade que cada anúncio
 * publicado mostra no ML ao lado do disponível da plataforma, com a correção
 * das diferenças.
 */
export function StockCheckSheet({ open, onOpenChange }: StockCheckSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl">{open && <CheckPanel />}</SheetContent>
    </Sheet>
  )
}

function CheckPanel() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: listingKeys.stockCheck(),
    queryFn: ({ signal }) => listingsApi.stockCheck(signal),
    staleTime: 0,
    refetchOnWindowFocus: false,
    // Acompanha a conferência enquanto ela roda no servidor.
    refetchInterval: (q) => (q.state.data?.status === 'running' ? 1500 : false),
  })
  const start = useMutation({
    mutationFn: () => listingsApi.startStockCheck(),
    onSuccess: (view) => queryClient.setQueryData(listingKeys.stockCheck(), view),
    onError: (err) =>
      toast.error(
        err instanceof ApiError ? err.message : 'Não foi possível começar a conferência agora.',
      ),
  })
  const fix = useMutation({
    mutationFn: (ids: string[]) => listingsApi.syncStock(ids),
    onSuccess: (result) => {
      if (result.failed > 0) {
        toast.warning(
          `${result.updated} anúncio(s) corrigido(s); o Mercado Livre recusou ${result.failed}. Veja o motivo na lista.`,
        )
      } else {
        toast.success(`Estoque reenviado ao Mercado Livre (${result.updated} item(ns)).`)
      }
      // Confere de novo para mostrar o resultado da correção.
      start.mutate()
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível corrigir agora.'),
  })

  // Ao abrir: confere sozinho se não há resultado ou se o último é antigo.
  const autoStarted = useRef(false)
  const view = query.data
  useEffect(() => {
    if (!view || autoStarted.current) return
    autoStarted.current = true
    if (shouldAutoStart(view)) start.mutate()
  }, [view, start])

  const data = view?.result ?? null
  const running = view?.status === 'running' || start.isPending
  const divergentIds = data
    ? [...new Set(data.items.filter((i) => i.state === 'divergent').map((i) => i.listingId))]
    : []

  return (
    <>
      <SheetHeader className="border-b">
        <SheetTitle className="flex items-center gap-2">
          <Warehouse className="size-4" aria-hidden />
          Conferência com o Mercado Livre
        </SheetTitle>
        <SheetDescription>
          O estoque vai sozinho para o Mercado Livre a cada mudança. Aqui você confere se cada
          anúncio publicado mostra o mesmo disponível da plataforma.
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-4 overflow-y-auto px-4">
        {view && running && <CheckProgress view={view} hasResult={!!data} />}

        {query.isError ? (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>
              {query.error instanceof ApiError
                ? query.error.message
                : 'Não foi possível conferir o estoque agora.'}
            </AlertDescription>
          </Alert>
        ) : (
          view?.error &&
          !running && (
            <Alert variant="destructive">
              <TriangleAlert />
              <AlertDescription>
                {view.error}
                {data && ' Abaixo, o resultado da conferência anterior.'}
              </AlertDescription>
            </Alert>
          )
        )}

        {!query.isError &&
          (!data ? (
            (!view || running) && (
              <div className="space-y-3" aria-label="Conferindo o estoque">
                <div className="grid grid-cols-4 gap-2">
                  {Array.from({ length: 4 }, (_, i) => (
                    <Skeleton key={i} className="h-16" />
                  ))}
                </div>
                {Array.from({ length: 3 }, (_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            )
          ) : data.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Nenhum anúncio publicado no Mercado Livre ainda.
            </p>
          ) : (
            <CheckResult
              data={data}
              fixing={fix.isPending}
              onFix={() => fix.mutate(divergentIds)}
              divergentListings={divergentIds.length}
            />
          ))}
      </div>

      <SheetFooter className="flex-row items-center justify-between border-t">
        <span className="text-xs text-muted-foreground">
          {data && `Conferido ${checkedAtLabel(data.checkedAt)}`}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => start.mutate()}
          disabled={running || fix.isPending}
        >
          {running ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
          {running ? 'Conferindo…' : 'Conferir de novo'}
        </Button>
      </SheetFooter>
    </>
  )
}

/** "às 14:05" hoje; "em 10/12 às 14:05" em outro dia. */
function checkedAtLabel(iso: string): string {
  const date = new Date(iso)
  const time = timeFormat.format(date)
  return date.toDateString() === new Date().toDateString()
    ? `às ${time}`
    : `em ${dayFormat.format(date)} às ${time}`
}

function CheckProgress({ view, hasResult }: { view: StockCheckStatusView; hasResult: boolean }) {
  const percent = stockCheckPercent(view)
  return (
    <div className="space-y-2 rounded-lg border px-3 py-2.5" aria-live="polite">
      <p className="flex items-center gap-2 text-sm">
        <LoaderCircle className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
        {view.total > 0
          ? `Conferindo ${formatQuantity(view.processed)} de ${formatQuantity(view.total)} itens no Mercado Livre…`
          : 'Começando a conferência…'}
      </p>
      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Andamento da conferência"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">
        A conferência continua no servidor mesmo se você fechar esta janela.
        {hasResult && ' Abaixo, o resultado da conferência anterior.'}
      </p>
    </div>
  )
}

function CheckResult({
  data,
  fixing,
  onFix,
  divergentListings,
}: {
  data: StockCheckView
  fixing: boolean
  onFix: () => void
  divergentListings: number
}) {
  const { summary } = data
  const attention = data.items
    .filter((i) => i.state !== 'ok')
    .sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state])

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Iguais" value={summary.ok} tone="success" />
        <Stat label="Diferentes" value={summary.divergent} tone="warning" />
        <Stat label="No Full" value={summary.fulfillment} />
        <Stat label="Não lidos" value={summary.unavailable} />
      </div>

      {summary.divergent > 0 ? (
        <Alert>
          <TriangleAlert />
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <span>
              {summary.divergent === 1
                ? '1 item mostra no Mercado Livre uma quantidade diferente da plataforma.'
                : `${summary.divergent} itens mostram no Mercado Livre uma quantidade diferente da plataforma.`}
            </span>
            <Button size="sm" className="shrink-0 sm:ml-auto" onClick={onFix} disabled={fixing}>
              {fixing ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
              {divergentListings === 1 ? 'Corrigir' : 'Corrigir todos'}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        attention.length === 0 && (
          <p className="flex items-center gap-2 rounded-lg border border-success/40 bg-success/10 px-3 py-2.5 text-sm">
            <CircleCheck className="size-4 shrink-0 text-success" aria-hidden />
            {summary.ok === 1
              ? 'Tudo certo: o item publicado mostra o mesmo estoque da plataforma.'
              : `Tudo certo: os ${summary.ok} itens publicados mostram o mesmo estoque da plataforma.`}
          </p>
        )
      )}

      {attention.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {attention.map((item) => (
            <CheckRow key={item.mlItemId} item={item} />
          ))}
        </ul>
      )}

      {summary.fulfillment > 0 && (
        <p className="text-xs text-muted-foreground">
          Itens no Full têm o estoque no armazém do Mercado Livre: a plataforma não altera essa
          quantidade.
        </p>
      )}
    </>
  )
}

function CheckRow({ item }: { item: StockCheckItem }) {
  return (
    <li className="space-y-1.5 px-3 py-2.5 text-sm">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{item.title}</p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="min-w-0 truncate font-mono">{item.sku}</span>
            <span aria-hidden>·</span>
            {item.permalink ? (
              <a
                href={item.permalink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1 hover:text-foreground hover:underline"
              >
                {item.mlItemId}
                <ExternalLink className="size-3" aria-hidden />
              </a>
            ) : (
              <span className="shrink-0">{item.mlItemId}</span>
            )}
          </p>
        </div>
        <StateBadge state={item.state} />
      </div>
      <div className="flex gap-4 text-xs tabular-nums">
        <span>
          <span className="text-muted-foreground">No Mercado Livre: </span>
          <span className={cn('font-semibold', item.state === 'divergent' && 'text-warning')}>
            {item.mlQuantity === null ? '—' : formatQuantity(item.mlQuantity)}
          </span>
        </span>
        <span>
          <span className="text-muted-foreground">Na plataforma: </span>
          <span className="font-semibold">{formatQuantity(item.available)}</span>
        </span>
      </div>
      {item.stockError && (
        <p className="text-xs text-destructive">Último envio recusado: {item.stockError}</p>
      )}
      {item.state === 'unavailable' && !item.stockError && (
        <p className="text-xs text-muted-foreground">
          Não foi possível ler o item no Mercado Livre (conta desconectada ou item removido).
        </p>
      )}
    </li>
  )
}

function StateBadge({ state }: { state: StockCheckState }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'shrink-0',
        state === 'divergent' && 'border-warning/50 text-warning',
        state === 'ok' && 'border-success/50 text-success',
      )}
    >
      {STATE_LABELS[state]}
    </Badge>
  )
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone?: 'success' | 'warning'
}) {
  return (
    <div className="rounded-lg border px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={cn(
          'text-lg font-semibold tabular-nums',
          tone === 'warning' && value > 0 && 'text-warning',
          tone === 'success' && value > 0 && 'text-success',
        )}
      >
        {formatQuantity(value)}
      </p>
    </div>
  )
}
