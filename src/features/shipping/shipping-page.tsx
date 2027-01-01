import { useQueryClient } from '@tanstack/react-query'
import { ChevronDown, Info, LoaderCircle, Printer, Truck, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  ordersApi,
  type LabelFormat,
  type OrderStatus,
  type OrderSummary,
} from '@/features/orders/orders-api'
import { orderKeys, useOrders } from '@/features/orders/use-orders'
import { ChannelFilterSelect } from '@/features/orders/channel-filter'
import { channelFromParams } from '@/features/orders/channel-params'
import { DispatchDialog } from '@/features/orders/dispatch-dialog'
import {
  commonShipmentSteps,
  nextShipmentSteps,
  runShipmentBatch,
  SHIPMENT_STEP_LABELS,
  type ShipmentStep,
  type ShipmentUpdateInput,
} from '@/features/orders/nuvemshop-shipment'
import {
  deadlineState,
  downloadBase64,
  labelState,
  logisticLabel,
  type DeadlineTone,
  type LabelTone,
} from './shipping'

/** Etapas da expedição: separar e embalar, despachar, acompanhar. */
const STEPS = [
  { param: 'preparar', status: 'paid', label: 'A preparar' },
  { param: 'prontos', status: 'ready_to_ship', label: 'Prontos para enviar' },
  { param: 'enviados', status: 'shipped', label: 'Enviados' },
] as const satisfies ReadonlyArray<{ param: string; status: OrderStatus; label: string }>

/** O ML aceita até 50 etiquetas por vez (e é o limite da seleção). */
const MAX_LABELS = 50
/** O pedido volta da Nuvemshop pela fila de importação (lida a cada 2 s). */
const REFRESH_AFTER_MS = [1500, 4000]
const PAGE_SIZE = 50

const LABEL_TONES: Record<LabelTone, string> = {
  muted: 'text-muted-foreground',
  info: 'border-info text-info',
  warning: 'border-warning text-warning-foreground',
  success: 'border-success text-success',
}

const DEADLINE_TONES: Record<DeadlineTone, string> = {
  late: 'text-destructive font-medium',
  today: 'text-warning-foreground font-medium',
  soon: 'text-foreground',
  ok: 'text-muted-foreground',
}

/** /expedicao: pedidos a despachar pelo prazo e etiquetas em lote. */
export function ShippingPage() {
  const [params, setParams] = useSearchParams()
  const step = STEPS.find((s) => s.param === params.get('etapa')) ?? STEPS[0]
  const shipped = step.status === 'shipped'
  const { channel, account } = channelFromParams(params)
  const query = useOrders({
    status: step.status,
    channel,
    account,
    dispatch: true,
    sort: shipped ? '-number' : 'deadline',
    pageSize: PAGE_SIZE,
  })
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<Map<string, OrderSummary>>(new Map())
  const [downloading, setDownloading] = useState(false)
  const rows = query.data?.items ?? []
  const canPrint = step.status === 'ready_to_ship'
  // Selecionáveis: etiqueta do ML pronta (nos prontos) ou envio da Nuvemshop com próxima etapa.
  const isSelectable = (o: OrderSummary) =>
    (canPrint && labelState(o.shipment, o.invoice, o.channel).printable) ||
    nextShipmentSteps(o).length > 0
  const selectable = rows.filter(isSelectable)
  const showSelect = canPrint || selectable.length > 0
  const allSelected = selectable.length > 0 && selectable.every((o) => selected.has(o.id))
  const selectedList = [...selected.values()]
  const selectedLabels = selectedList.filter((o) => o.channel !== 'nuvemshop')
  const selectedNuvemshop = selectedList.filter((o) => o.channel === 'nuvemshop')
  const bulkSteps = commonShipmentSteps(selectedNuvemshop)
  const [running, setRunning] = useState<ShipmentStep | null>(null)
  /** Pedidos a despachar (abre o diálogo; um pedido pede o rastreio). */
  const [dispatchTarget, setDispatchTarget] = useState<OrderSummary[] | null>(null)
  const waiting = rows.filter((o) => o.shipment?.substatus === 'invoice_pending')
  // Com nota emitida: falta só enviar ao ML (ainda não feito pelo sistema).
  const notSent = waiting.filter((o) => o.invoice?.status === 'authorized').length
  const waitingInvoice = waiting.length - notSent

  function changeStep(param: string) {
    setSelected(new Map())
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (param === STEPS[0].param) next.delete('etapa')
        else next.set('etapa', param)
        return next
      },
      { replace: true },
    )
  }

  function changeChannel(values: { canal: string | null; conta: string | null }) {
    setSelected(new Map())
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(values)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true },
    )
  }

  function toggle(order: OrderSummary, checked: boolean) {
    const next = new Map(selected)
    if (checked) next.set(order.id, order)
    else next.delete(order.id)
    setSelected(next)
  }

  function refreshSoon() {
    for (const ms of REFRESH_AFTER_MS) {
      setTimeout(() => void queryClient.invalidateQueries({ queryKey: orderKeys.lists() }), ms)
    }
  }

  async function applyStep(orders: OrderSummary[], input: ShipmentUpdateInput) {
    setRunning(input.step)
    try {
      const { done, failed } = await runShipmentBatch(orders, input)
      if (done > 0) {
        toast.success(
          done === 1 ? 'Envio atualizado na Nuvemshop' : `${done} envios atualizados na Nuvemshop`,
        )
      }
      if (failed.length > 0) {
        toast.error(
          failed.length === 1
            ? `Pedido #${failed[0].number} não foi atualizado`
            : `${failed.length} pedidos não foram atualizados`,
          {
            description: failed
              .slice(0, 3)
              .map((f) => `#${f.number}: ${f.message}`)
              .join('\n'),
          },
        )
      }
      setSelected(new Map())
      setDispatchTarget(null)
      refreshSoon()
    } finally {
      setRunning(null)
    }
  }

  function runStep(orders: OrderSummary[], target: ShipmentStep) {
    if (target === 'dispatched') setDispatchTarget(orders)
    else void applyStep(orders, { step: target })
  }

  async function download(format: LabelFormat) {
    const orders = selectedLabels
    const accounts = new Set(orders.map((o) => o.shipment?.accountId))
    if (accounts.size > 1) {
      toast.error('Selecione pedidos de uma conta do Mercado Livre por vez')
      return
    }
    const [mlUserId] = accounts
    if (!mlUserId) return
    setDownloading(true)
    try {
      const file = await ordersApi.shippingLabels({
        mlUserId,
        shipmentIds: orders.flatMap((o) => (o.shipment ? [o.shipment.externalId] : [])),
        format,
      })
      downloadBase64(file)
      toast.success(
        orders.length === 1 ? 'Etiqueta baixada' : `${orders.length} etiquetas baixadas`,
      )
      setSelected((prev) => new Map([...prev].filter(([, o]) => o.channel === 'nuvemshop')))
      // O ML marca como impressa; os pedidos se atualizam em instantes.
      setTimeout(() => void queryClient.invalidateQueries({ queryKey: orderKeys.lists() }), 4000)
    } catch (err) {
      const causes =
        err instanceof ApiError && Array.isArray((err.body as { causes?: unknown })?.causes)
          ? ((err.body as { causes: string[] }).causes ?? [])
          : []
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível baixar as etiquetas', {
        description: causes.slice(0, 3).join('\n') || undefined,
      })
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expedição"
        description="Pedidos para separar, embalar e despachar, do prazo mais curto ao mais longo. Pedidos do Full ficam de fora: o Mercado Livre envia do armazém dele."
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={step.param} onValueChange={changeStep} className="min-w-0">
          <TabsList>
            {STEPS.map((s) => (
              <TabsTrigger key={s.param} value={s.param}>
                {s.label}
                {query.data && ` (${query.data.counts[s.status]})`}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <ChannelFilterSelect
          channel={channel}
          account={account}
          onChange={changeChannel}
          className="w-full sm:w-56"
        />
      </div>

      {waitingInvoice > 0 && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertDescription>
            {waitingInvoice === 1
              ? '1 pedido aguarda a nota fiscal'
              : `${waitingInvoice} pedidos aguardam a nota fiscal`}
            : emita a nota no pedido. O Mercado Livre só libera a etiqueta depois de recebê-la.
          </AlertDescription>
        </Alert>
      )}
      {notSent > 0 && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertDescription>
            {notSent === 1
              ? '1 pedido já tem a nota emitida'
              : `${notSent} pedidos já têm a nota emitida`}
            , mas o envio da nota ao Mercado Livre ainda não existe no sistema. Até lá, o ML não
            libera a etiqueta desses pedidos.
          </AlertDescription>
        </Alert>
      )}

      {showSelect && (
        <div
          className={cn(
            'flex flex-wrap items-center gap-2 rounded-lg border px-4 py-2.5 text-sm transition-colors',
            selected.size > 0 ? 'border-info/40 bg-accent' : 'bg-muted/30',
          )}
        >
          <span className="text-muted-foreground">
            {selected.size === 0
              ? canPrint
                ? 'Selecione os pedidos para baixar as etiquetas ou marcar o envio de uma vez'
                : 'Selecione os pedidos da Nuvemshop para marcar o envio de uma vez'
              : selected.size === 1
                ? '1 pedido selecionado'
                : `${selected.size} pedidos selecionados`}
          </span>
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            {(downloading || running) && (
              <LoaderCircle className="size-4 animate-spin self-center" />
            )}
            {bulkSteps.map((s) => (
              <Button
                key={s}
                size="sm"
                variant="outline"
                disabled={!!running || downloading}
                onClick={() => runStep(selectedNuvemshop, s)}
              >
                {SHIPMENT_STEP_LABELS[s]}
              </Button>
            ))}
            {canPrint && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="sm"
                    disabled={downloading || !!running || selectedLabels.length === 0}
                  >
                    <Printer />
                    Baixar etiquetas
                    <ChevronDown />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => void download('pdf')}>
                    PDF (impressora comum)
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void download('zpl')}>
                    ZPL (impressora térmica)
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      )}

      {query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar os pedidos.'}
          </AlertDescription>
        </Alert>
      ) : query.isPending ? (
        <Card>
          <CardContent className="space-y-3 py-6">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </CardContent>
        </Card>
      ) : rows.length === 0 ? (
        <EmptyState icon={Truck} title={`Nenhum pedido em "${step.label}"`}>
          {channel
            ? 'Nenhum pedido deste canal nesta etapa. Escolha "Todos os canais" para ver os demais.'
            : shipped
              ? 'Os pedidos despachados aparecem aqui até serem entregues.'
              : 'Quando houver vendas para despachar, elas aparecem aqui pelo prazo.'}
        </EmptyState>
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                {showSelect && (
                  <TableHead className="w-10 pl-4">
                    <Checkbox
                      aria-label="Selecionar todos"
                      checked={allSelected}
                      disabled={selectable.length === 0}
                      onCheckedChange={(checked) =>
                        setSelected(
                          checked === true
                            ? new Map(selectable.slice(0, MAX_LABELS).map((o) => [o.id, o]))
                            : new Map(),
                        )
                      }
                    />
                  </TableHead>
                )}
                <TableHead className={showSelect ? '' : 'pl-4'}>Pedido</TableHead>
                <TableHead>Produtos</TableHead>
                <TableHead>Envio</TableHead>
                <TableHead>{shipped ? 'Rastreio' : 'Despachar até'}</TableHead>
                <TableHead className="pr-4">Etiqueta</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((o) => {
                const label = labelState(o.shipment, o.invoice, o.channel)
                const deadline = deadlineState(o.shipment?.handlingDeadline ?? null)
                const nuvemshopSteps = nextShipmentSteps(o)
                const canSelect =
                  isSelectable(o) && (selected.has(o.id) || selected.size < MAX_LABELS)
                return (
                  <TableRow key={o.id} data-state={selected.has(o.id) ? 'selected' : undefined}>
                    {showSelect && (
                      <TableCell className="pl-4">
                        <Checkbox
                          aria-label={`Selecionar o pedido #${o.number}`}
                          checked={selected.has(o.id)}
                          disabled={!canSelect}
                          onCheckedChange={(checked) => toggle(o, checked === true)}
                        />
                      </TableCell>
                    )}
                    <TableCell className={showSelect ? '' : 'pl-4'}>
                      <Link
                        to={`/pedidos/${o.id}`}
                        className="inline-flex min-h-6 min-w-6 items-center font-medium hover:underline"
                      >
                        #{o.number}
                      </Link>
                      <div className="text-sm text-muted-foreground">{o.customerName}</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <ProductThumbnail
                          url={o.firstItem.imageUrl}
                          alt={o.firstItem.productName}
                        />
                        <div className="min-w-0">
                          <div className="truncate">
                            {o.itemCount > 1 && <strong>{o.itemCount}× </strong>}
                            {o.firstItem.productName}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {[
                              o.firstItem.label,
                              o.otherItems > 0 &&
                                `+${o.otherItems} ${o.otherItems === 1 ? 'produto' : 'produtos'}`,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{logisticLabel(o.shipment, o.channel)}</TableCell>
                    <TableCell>
                      {shipped ? (
                        (o.shipment?.trackingNumber ?? (
                          <span className="text-muted-foreground">—</span>
                        ))
                      ) : deadline ? (
                        <span className={DEADLINE_TONES[deadline.tone]}>{deadline.text}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="pr-4">
                      <Badge
                        variant="outline"
                        className={LABEL_TONES[label.tone]}
                        title={label.hint}
                      >
                        {label.hint && <Info />}
                        {label.label}
                      </Badge>
                      {nuvemshopSteps.length > 0 && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="ml-1 h-7 px-2"
                              disabled={!!running}
                              aria-label={`Envio do pedido #${o.number}`}
                            >
                              Envio
                              <ChevronDown />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {nuvemshopSteps.map((s) => (
                              <DropdownMenuItem key={s} onSelect={() => runStep([o], s)}>
                                {SHIPMENT_STEP_LABELS[s]}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <DispatchDialog
        key={dispatchTarget?.map((o) => o.id).join(',') ?? 'fechado'}
        open={!!dispatchTarget}
        count={dispatchTarget?.length ?? 1}
        pending={running === 'dispatched'}
        onCancel={() => setDispatchTarget(null)}
        onConfirm={(input) =>
          dispatchTarget && void applyStep(dispatchTarget, { step: 'dispatched', ...input })
        }
      />
    </div>
  )
}
