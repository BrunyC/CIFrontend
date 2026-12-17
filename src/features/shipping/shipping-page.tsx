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

/** O ML aceita até 50 etiquetas por vez. */
const MAX_LABELS = 50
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
  const query = useOrders({
    status: step.status,
    dispatch: true,
    sort: shipped ? '-number' : 'deadline',
    pageSize: PAGE_SIZE,
  })
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<Map<string, OrderSummary>>(new Map())
  const [downloading, setDownloading] = useState(false)
  const rows = query.data?.items ?? []
  const printable = rows.filter((o) => labelState(o.shipment, o.invoice, o.channel).printable)
  const allSelected = printable.length > 0 && printable.every((o) => selected.has(o.id))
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

  function toggle(order: OrderSummary, checked: boolean) {
    const next = new Map(selected)
    if (checked) next.set(order.id, order)
    else next.delete(order.id)
    setSelected(next)
  }

  async function download(format: LabelFormat) {
    const orders = [...selected.values()]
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
      setSelected(new Map())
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

      <Tabs value={step.param} onValueChange={changeStep}>
        <TabsList>
          {STEPS.map((s) => (
            <TabsTrigger key={s.param} value={s.param}>
              {s.label}
              {query.data && ` (${query.data.counts[s.status]})`}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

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

      {step.status === 'ready_to_ship' && (
        <div
          className={cn(
            'flex flex-wrap items-center gap-2 rounded-lg border px-4 py-2.5 text-sm transition-colors',
            selected.size > 0 ? 'border-info/40 bg-accent' : 'bg-muted/30',
          )}
        >
          <span className="text-muted-foreground">
            {selected.size === 0
              ? 'Selecione os pedidos com etiqueta pronta para baixar todas de uma vez'
              : selected.size === 1
                ? '1 pedido selecionado'
                : `${selected.size} pedidos selecionados`}
          </span>
          <div className="flex gap-2 sm:ml-auto">
            {downloading && <LoaderCircle className="size-4 animate-spin self-center" />}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" disabled={downloading || selected.size === 0}>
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
          {shipped
            ? 'Os pedidos despachados aparecem aqui até serem entregues.'
            : 'Quando houver vendas para despachar, elas aparecem aqui pelo prazo.'}
        </EmptyState>
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                {step.status === 'ready_to_ship' && (
                  <TableHead className="w-10 pl-4">
                    <Checkbox
                      aria-label="Selecionar todos com etiqueta pronta"
                      checked={allSelected}
                      disabled={printable.length === 0}
                      onCheckedChange={(checked) =>
                        setSelected(
                          checked === true
                            ? new Map(printable.slice(0, MAX_LABELS).map((o) => [o.id, o]))
                            : new Map(),
                        )
                      }
                    />
                  </TableHead>
                )}
                <TableHead className={step.status === 'ready_to_ship' ? '' : 'pl-4'}>
                  Pedido
                </TableHead>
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
                const canSelect =
                  label.printable && (selected.has(o.id) || selected.size < MAX_LABELS)
                return (
                  <TableRow key={o.id} data-state={selected.has(o.id) ? 'selected' : undefined}>
                    {step.status === 'ready_to_ship' && (
                      <TableCell className="pl-4">
                        <Checkbox
                          aria-label={`Selecionar o pedido #${o.number}`}
                          checked={selected.has(o.id)}
                          disabled={!canSelect}
                          onCheckedChange={(checked) => toggle(o, checked === true)}
                        />
                      </TableCell>
                    )}
                    <TableCell className={step.status === 'ready_to_ship' ? '' : 'pl-4'}>
                      <Link to={`/pedidos/${o.id}`} className="font-medium hover:underline">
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
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  )
}
