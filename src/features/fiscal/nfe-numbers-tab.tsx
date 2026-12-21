import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, Download, LoaderCircle, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { useCan } from '@/features/auth/permissions'
import { downloadBase64 } from '@/features/shipping/shipping'
import { dateTime } from '@/lib/dates'
import { normalizeReason } from './invoice'
import { StuckNotice } from './stuck-notice'
import {
  CANCEL_REASON_MAX,
  CANCEL_REASON_MIN,
  nfeApi,
  type NfeVoidView,
  type NumberGap,
  type NumberRange,
} from './nfe-api'
import {
  formatRange,
  gapDeadline,
  hasPendingVoid,
  overdueGaps,
  rangeProblem,
  rangeSize,
  VOID_STATUS_LABELS,
} from './nfe-numbers'

const numbersKey = ['nfe-numbers'] as const

/** Enquanto a SEFAZ não responde, a tela confere de novo a cada 2 s. */
const POLL_MS = 2000

/**
 * Numeração da NF-e: números reservados que não viraram nota (rejeitada de
 * pedido cancelado, falha na emissão ou numeração pulada) e a inutilização
 * deles na SEFAZ.
 */
export function NumbersTab() {
  const canVoid = useCan('invoices.issue')
  const [voiding, setVoiding] = useState<{ series: number; gap: NumberRange } | null>(null)
  const numbers = useQuery({
    queryKey: numbersKey,
    queryFn: ({ signal }) => nfeApi.numbers(signal),
    refetchInterval: (query) => (hasPendingVoid(query.state.data?.voids) ? POLL_MS : false),
  })

  if (numbers.isPending) return <Skeleton className="h-40 w-full" />
  if (numbers.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {numbers.error instanceof ApiError
            ? numbers.error.message
            : 'Não foi possível carregar a numeração.'}
        </AlertDescription>
      </Alert>
    )
  }
  const { series, voids } = numbers.data
  const withGaps = series.filter((s) => s.gapCount > 0)
  const overdue = overdueGaps(withGaps)

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Números sem nota</CardTitle>
          <CardDescription>
            Todo número reservado precisa virar nota ou ser inutilizado na SEFAZ, até o dia 10 do
            mês seguinte ao da quebra da sequência (quando um número depois dele vira nota). Sobra
            número quando a nota é rejeitada e o pedido é cancelado, quando a emissão falha no meio
            ou quando o próximo número é pulado nos padrões da nota. Nota denegada não entra aqui: o
            número dela fica usado.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {overdue > 0 && (
            <Alert variant="destructive">
              <TriangleAlert />
              <AlertDescription>
                {overdue === 1
                  ? 'Uma faixa passou do prazo de inutilização.'
                  : `${overdue} faixas passaram do prazo de inutilização.`}{' '}
                Inutilize o quanto antes e confira com o contador se há multa no seu estado.
              </AlertDescription>
            </Alert>
          )}
          {withGaps.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
              <CircleCheck className="size-4" aria-hidden />
              {series.length === 0
                ? 'Nenhuma nota emitida ainda.'
                : 'Todos os números reservados viraram nota ou foram inutilizados.'}
            </p>
          ) : (
            <ul className="divide-y">
              {withGaps.flatMap((s) =>
                s.gaps.map((gap) => (
                  <li
                    key={`${s.series}-${gap.from}`}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"
                  >
                    <span className="font-medium">
                      Série {s.series}, {formatRange(gap)}
                    </span>
                    {rangeSize(gap) > 1 && (
                      <span className="text-muted-foreground">{rangeSize(gap)} números</span>
                    )}
                    <DeadlineBadge gap={gap} />
                    {canVoid && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="ml-auto"
                        onClick={() => setVoiding({ series: s.series, gap })}
                      >
                        Inutilizar
                      </Button>
                    )}
                  </li>
                )),
              )}
            </ul>
          )}
          {withGaps.some((s) => s.gaps.reduce((sum, g) => sum + rangeSize(g), 0) < s.gapCount) && (
            <p className="mt-2 text-xs text-muted-foreground">
              Mostrando as primeiras faixas. Inutilize estas para ver as próximas.
            </p>
          )}
        </CardContent>
      </Card>

      {voids.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Inutilizações</CardTitle>
            <CardDescription>Pedidos de inutilização enviados à SEFAZ.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {voids.map((v) => (
                <VoidRow key={v.id} item={v} canRecheck={canVoid} />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {voiding && (
        <VoidNumbersDialog
          series={voiding.series}
          gap={voiding.gap}
          open
          onOpenChange={(open) => !open && setVoiding(null)}
        />
      )}
    </div>
  )
}

function VoidRow({ item, canRecheck }: { item: NfeVoidView; canRecheck: boolean }) {
  const queryClient = useQueryClient()
  const [downloading, setDownloading] = useState(false)

  async function recheck() {
    try {
      await nfeApi.recheckVoid(item.id)
    } finally {
      void queryClient.invalidateQueries({ queryKey: numbersKey })
    }
  }

  async function download() {
    setDownloading(true)
    try {
      const file = await nfeApi.voidFile(item.id)
      downloadBase64({
        filename: file.fileName,
        contentType: file.contentType,
        base64: file.base64,
      })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível baixar o arquivo.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <li className="space-y-1 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">
          Série {item.series}, {formatRange(item)}
        </span>
        <Badge
          variant={
            item.status === 'refused'
              ? 'destructive'
              : item.status === 'voided'
                ? 'secondary'
                : 'outline'
          }
        >
          {item.status === 'processing' && <LoaderCircle className="animate-spin" />}
          {VOID_STATUS_LABELS[item.status]}
        </Badge>
        <span className="text-muted-foreground">
          {dateTime.format(new Date(item.voidedAt ?? item.requestedAt))}
          {item.protocol && <> · protocolo {item.protocol}</>}
        </span>
        {item.hasXml && (
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            disabled={downloading}
            onClick={() => void download()}
          >
            {downloading ? <LoaderCircle className="animate-spin" /> : <Download />}
            XML
          </Button>
        )}
      </div>
      <p className="text-muted-foreground">Justificativa: {item.reason}</p>
      {item.status === 'processing' && item.stuck && (
        <StuckNotice what="A inutilização" onRecheck={canRecheck ? recheck : undefined} />
      )}
      {item.refusal && (
        <p className="text-destructive">
          Recusada (código {item.refusal.code}): {item.refusal.message}. Os números continuam sem
          nota: dá para pedir de novo.
        </p>
      )}
    </li>
  )
}

/**
 * Pede a inutilização de uma faixa dentro da faixa sem nota, com a
 * justificativa exigida pela SEFAZ. O resultado chega depois.
 */
function VoidNumbersDialog({
  series,
  gap,
  open,
  onOpenChange,
}: {
  series: number
  gap: NumberRange
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [from, setFrom] = useState(String(gap.from))
  const [to, setTo] = useState(String(gap.to))
  const [reason, setReason] = useState('')
  const [sending, setSending] = useState(false)
  const range = { from: Number(from || Number.NaN), to: Number(to || Number.NaN) }
  const problem = rangeProblem(range, gap)
  const length = normalizeReason(reason).length
  const validReason = length >= CANCEL_REASON_MIN && length <= CANCEL_REASON_MAX

  async function submit() {
    setSending(true)
    try {
      await nfeApi.voidNumbers({ series, ...range, reason: normalizeReason(reason) })
      void queryClient.invalidateQueries({ queryKey: numbersKey })
      void queryClient.invalidateQueries({ queryKey: ['nfe-pending'] })
      toast.success('Inutilização enviada para a SEFAZ.')
      onOpenChange(false)
    } catch (err) {
      void queryClient.invalidateQueries({ queryKey: numbersKey })
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível pedir a inutilização.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !sending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Inutilizar números da série {series}?</DialogTitle>
          <DialogDescription>
            A inutilização vai para a SEFAZ e não pode ser desfeita: os números não poderão mais ser
            usados em nenhuma nota.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field>
            <FieldLabel htmlFor="void-from">Do número</FieldLabel>
            <Input
              id="void-from"
              type="number"
              inputMode="numeric"
              min={gap.from}
              max={gap.to}
              value={from}
              aria-invalid={!!problem}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="void-to">Até o número</FieldLabel>
            <Input
              id="void-to"
              type="number"
              inputMode="numeric"
              min={gap.from}
              max={gap.to}
              value={to}
              aria-invalid={!!problem}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
        </div>
        {problem && <p className="text-sm text-destructive">{problem}</p>}
        <Field>
          <FieldLabel htmlFor="void-reason">Justificativa</FieldLabel>
          <Textarea
            id="void-reason"
            rows={3}
            maxLength={CANCEL_REASON_MAX}
            placeholder="Ex.: nota rejeitada e pedido cancelado, número não utilizado"
            value={reason}
            aria-invalid={length > 0 && !validReason}
            onChange={(e) => setReason(e.target.value)}
          />
          <FieldDescription className="flex justify-between gap-2">
            <span>
              De {CANCEL_REASON_MIN} a {CANCEL_REASON_MAX} caracteres (exigência da SEFAZ).
            </span>
            <span className="tabular-nums">
              {length}/{CANCEL_REASON_MAX}
            </span>
          </FieldDescription>
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
            Voltar
          </Button>
          <Button
            variant="destructive"
            disabled={!!problem || !validReason || sending}
            onClick={() => void submit()}
          >
            {sending && <LoaderCircle className="animate-spin" />}
            Inutilizar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Prazo para inutilizar a faixa (dia 10 do mês seguinte à quebra). */
function DeadlineBadge({ gap }: { gap: NumberGap }) {
  const state = gapDeadline(gap)
  if (state.kind === 'none') {
    return (
      <span className="text-muted-foreground" title="Nenhum número depois desta faixa virou nota">
        Sem prazo ainda
      </span>
    )
  }
  return (
    <Badge
      variant={
        state.kind === 'overdue' ? 'destructive' : state.kind === 'soon' ? 'secondary' : 'outline'
      }
    >
      {state.label}
    </Badge>
  )
}
