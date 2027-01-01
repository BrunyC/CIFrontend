import { useQueryClient } from '@tanstack/react-query'
import { BackButton } from '@/components/layout/back-button'
import { useCan } from '@/features/auth/permissions'
import {
  CircleAlert,
  ExternalLink,
  Info,
  Link2,
  Link2Off,
  LoaderCircle,
  PackageCheck,
  PackageX,
  ShieldAlert,
  ShoppingCart,
  TriangleAlert,
  Undo2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { useBreadcrumb } from '@/components/layout/breadcrumb-context'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { documentKind, formatDocument } from '@/lib/brazil'
import { formatMoney } from '@/lib/money'
import { inventoryKeys } from '@/features/inventory/use-inventory'
import { NfePreviewCard } from '@/features/fiscal/nfe-preview-card'
import { CancelInvoiceDialog } from '@/features/fiscal/cancel-invoice-dialog'
import { cancelState, invoiceTitle, normalizeReason } from '@/features/fiscal/invoice'
import { CANCEL_REASON_MIN } from '@/features/fiscal/nfe-api'
import { returnKey, useOrderInvoice, useOrderReturn } from '@/features/fiscal/use-invoice'
import { ReturnInvoiceDialog } from '@/features/fiscal/return-invoice-dialog'
import { canRequestReturn } from '@/features/fiscal/return-invoice'
import { nfeApi } from '@/features/fiscal/nfe-api'
import {
  channelItemUrl,
  channelOrderUrl,
  isChannelOrder,
  lateLinkedItems,
  linkResultText,
  unlinkedItems,
} from './channel-order'
import { EditCustomerDialog } from './edit-customer-dialog'
import { ordersApi, type OrderDetail, type OrderStatus, type PostalAddress } from './orders-api'
import { OrderStatusBadge } from './order-status-badge'
import { CHANNEL_LABELS, STATUS_LABELS, statusActions, type StatusAction } from './order-status'
import { ProductPicker } from './product-picker'
import { addressLines } from './recipient'
import { orderKeys, useOrder } from './use-orders'
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from './payment'
import { PaymentMethodSelect } from './payment-method-select'
import { RefundDialog } from './refund-dialog'
import { useChannelAccounts } from './use-channel-accounts'
import { NuvemshopShipmentCard } from './nuvemshop-shipment-card'
import { ContactBuyerButton } from '@/features/messages/contact-buyer-dialog'
import { claimOutcome, claimStageLabel, claimTypeLabel } from '@/features/messages/claims'
import { useOrderClaims } from '@/features/messages/use-messages'
import { dateTime } from '@/lib/dates'

/** Status que pedem uma observação opcional (rastreio, motivo). */
const NOTE_PROMPT: Partial<Record<OrderStatus, { label: string; placeholder: string }>> = {
  shipped: { label: 'Código de rastreio (opcional)', placeholder: 'Ex.: AB123456789BR' },
  cancelled: { label: 'Motivo (opcional)', placeholder: 'Ex.: cliente desistiu' },
  returned: { label: 'Motivo (opcional)', placeholder: 'Ex.: produto com defeito' },
}

/** Tela anterior (ex.: Nota fiscal ou Financeiro) ou, aberto direto, a lista. */
const backLink = <BackButton fallback={{ to: '/pedidos', label: 'Pedidos' }} />

export function OrderDetailPage() {
  const { id } = useParams()
  const query = useOrder(id)
  useBreadcrumb(query.data ? `#${query.data.number}` : null)

  if (query.isError) {
    const notFound = query.error instanceof ApiError && query.error.status === 404
    return (
      <div className="space-y-6">
        <PageHeader eyebrow={backLink} title={notFound ? 'Pedido não encontrado' : 'Erro'} />
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>
            {notFound
              ? 'Este pedido não existe ou pertence a outra loja.'
              : 'Não foi possível carregar o pedido.'}
          </AlertDescription>
        </Alert>
      </div>
    )
  }
  if (!query.data) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow={backLink} title={<Skeleton className="h-8 w-48" />} />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  return <OrderView order={query.data} />
}

function OrderView({ order }: { order: OrderDetail }) {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState<OrderStatus | null>(null)
  const [prompt, setPrompt] = useState<StatusAction | null>(null)
  const [editingCustomer, setEditingCustomer] = useState(false)
  /** Item sendo ligado ao catálogo. */
  const [linking, setLinking] = useState<number | null>(null)
  const canCancel = useCan('orders.cancel')
  const canIssue = useCan('invoices.issue')
  const invoice = useOrderInvoice(order.id).data?.invoice ?? null
  /** Nota autorizada que ainda dá para cancelar (o pedido vai ser cancelado). */
  const activeInvoice = cancelState(invoice, 'cancelled').kind === 'available' ? invoice : null
  /** Pedido recém-cancelado: oferece cancelar a nota (motivo vem da observação). */
  const [cancelInvoiceReason, setCancelInvoiceReason] = useState<string | null>(null)
  /** Nota de venda autorizada (pode ganhar nota de devolução). */
  const saleInvoice =
    invoice?.status === 'authorized' && invoice.cancellation?.status !== 'processing'
      ? invoice
      : null
  const returnOverview = useOrderReturn(order.id, !!saleInvoice).data
  /** Devolução recém-registrada: oferece a nota de devolução. */
  const [offerReturn, setOfferReturn] = useState(false)
  // Sem a permissão, o cancelamento nem aparece (o backend também recusa).
  const actions = statusActions(order.status, order.nextStatuses).filter(
    (a) => canCancel || a.to !== 'cancelled',
  )

  // O estoque respondeu (baixou ou cancelou por falta): saldo e lista mudaram.
  const lastStockStatus = useRef(order.stockStatus)
  useEffect(() => {
    if (lastStockStatus.current === 'pending' && order.stockStatus !== 'pending') {
      void queryClient.invalidateQueries({ queryKey: inventoryKeys.all })
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists() })
    }
    lastStockStatus.current = order.stockStatus
  }, [order.stockStatus, queryClient])

  async function linkItem(index: number, variantId: string) {
    setLinking(index)
    try {
      const { linkedElsewhere, ...updated } = await ordersApi.linkItem(order.id, index, variantId)
      queryClient.setQueryData(orderKeys.detail(order.id), updated)
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists() })
      toast.success(linkResultText(updated.items[index], linkedElsewhere))
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível ligar o item.')
    } finally {
      setLinking(null)
    }
  }

  async function changeStatus(to: OrderStatus, note?: string, paymentMethod?: PaymentMethod) {
    setPending(to)
    try {
      const updated = await ordersApi.changeStatus(order.id, {
        status: to,
        version: order.version,
        ...(note?.trim() && { note: note.trim() }),
        ...(paymentMethod && { paymentMethod }),
      })
      queryClient.setQueryData(orderKeys.detail(order.id), updated)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: orderKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: inventoryKeys.all }),
        // Pago, cancelado...: muda o que falta para a nota.
        queryClient.invalidateQueries({ queryKey: ['nfe-pending'] }),
      ])
      toast.success(`Pedido #${order.number}: ${STATUS_LABELS[to].toLowerCase()}`)
      setPrompt(null)
      if (to === 'cancelled' && activeInvoice && canIssue) {
        const reason = normalizeReason(note ?? '')
        setCancelInvoiceReason(reason.length >= CANCEL_REASON_MIN ? reason : '')
      }
      if (to === 'returned' && saleInvoice && canIssue) {
        const overview = await queryClient.fetchQuery({
          queryKey: returnKey(order.id),
          queryFn: ({ signal }) => nfeApi.returnOverview(order.id, signal),
          staleTime: 0,
        })
        // Primeira devolução ou mais uma (com algo ainda por voltar).
        if (canRequestReturn(overview) && overview.invoice?.status !== 'rejected') {
          setOfferReturn(true)
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        await queryClient.invalidateQueries({ queryKey: orderKeys.detail(order.id) })
        setPrompt(null)
      }
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível atualizar o pedido.')
    } finally {
      setPending(null)
    }
  }

  function run(action: StatusAction) {
    if (NOTE_PROMPT[action.to] || action.confirm || action.to === 'paid') setPrompt(action)
    else void changeStatus(action.to)
  }

  const primary = actions.find((a) => !a.destructive)
  const channelUrl = channelOrderUrl(order)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={backLink}
        title={`Pedido #${order.number}`}
        badges={<OrderStatusBadge status={order.status} className="text-sm" />}
        description={[
          dateTime.format(new Date(order.createdAt)),
          CHANNEL_LABELS[order.channel],
          order.ref && `venda ${order.ref.externalId}`,
        ]
          .filter(Boolean)
          .join(' · ')}
        actions={
          channelUrl ? (
            <Button variant="outline" asChild>
              <a href={channelUrl} target="_blank" rel="noreferrer">
                <ExternalLink />
                Ver no {CHANNEL_LABELS[order.channel]}
              </a>
            </Button>
          ) : (
            actions.map((action) => (
              <Button
                key={action.to}
                variant={
                  action === primary ? 'default' : action.destructive ? 'destructive' : 'outline'
                }
                disabled={!!pending}
                onClick={() => run(action)}
              >
                {pending === action.to && <LoaderCircle className="animate-spin" />}
                {action.label}
              </Button>
            ))
          )
        }
      />

      <StockNotice order={order} />
      <RefundNotice order={order} canRefund={canCancel} />
      <ChannelNotice order={order} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Itens</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-6">Produto</TableHead>
                    <TableHead className="text-right">Qtd.</TableHead>
                    <TableHead className="text-right">Preço</TableHead>
                    <TableHead className="pr-6 text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {order.items.map((item, index) => (
                    <TableRow key={item.variantId ?? `${item.externalItemId}-${index}`}>
                      <TableCell className="max-w-80 pl-6">
                        <div className="flex items-center gap-3">
                          <ProductThumbnail url={item.imageUrl} alt={item.productName} />
                          <div className="min-w-0">
                            <p className="flex items-center gap-2">
                              {item.productId ? (
                                <Link
                                  to={`/produtos/${item.productId}`}
                                  className="truncate font-medium hover:underline"
                                >
                                  {item.productName}
                                </Link>
                              ) : (
                                <span className="truncate font-medium">{item.productName}</span>
                              )}
                              {item.kind === 'kit' && <Badge variant="secondary">Kit</Badge>}
                              {!item.linked && <Badge variant="outline">Sem cadastro</Badge>}
                              {item.lateLink && (
                                <Badge
                                  variant="outline"
                                  title="Ligado ao catálogo depois do pagamento: este item não saiu do estoque"
                                >
                                  Vinculado após o pagamento
                                </Badge>
                              )}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {item.sku ? <span className="font-mono">{item.sku}</span> : 'Sem SKU'}
                              {item.label && ` · ${item.label}`}
                              <ChannelItemLink order={order} externalItemId={item.externalItemId} />
                            </p>
                            {!item.linked && isChannelOrder(order) && (
                              <ProductPicker
                                size="xs"
                                disabled={linking !== null}
                                onSelect={(v) => void linkItem(index, v.variantId)}
                              >
                                {linking === index ? (
                                  <LoaderCircle className="animate-spin" />
                                ) : (
                                  <Link2 />
                                )}
                                Vincular a um produto
                              </ProductPicker>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{item.quantity}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">
                        {formatMoney(item.unitPrice)}
                      </TableCell>
                      <TableCell className="pr-6 text-right whitespace-nowrap tabular-nums">
                        {formatMoney(item.total)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter className="bg-transparent">
                  <TotalRow label="Produtos" value={order.itemsTotal} />
                  <TotalRow label="Frete" value={order.shippingPrice} />
                  {order.discount > 0 && <TotalRow label="Desconto" value={-order.discount} />}
                  <TotalRow label="Total" value={order.total} strong />
                </TableFooter>
              </Table>
            </CardContent>
          </Card>
          <NfePreviewCard order={order} />
        </div>

        <div className="space-y-6">
          <ChannelCard order={order} url={channelUrl} />
          <NuvemshopShipmentCard order={order} />
          <GroupCard order={order} />
          <Card>
            <CardHeader>
              <CardTitle>Cliente</CardTitle>
              {order.customerEditable && (
                <CardAction>
                  <Button variant="outline" size="sm" onClick={() => setEditingCustomer(true)}>
                    Corrigir
                  </Button>
                </CardAction>
              )}
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {order.buyerDataRestricted && (
                <Alert>
                  <ShieldAlert />
                  <AlertDescription>
                    O comprador pediu a exclusão dos dados. Ficaram só os que a lei manda guardar,
                    com acesso restrito ao dono e aos administradores.
                  </AlertDescription>
                </Alert>
              )}
              <div className="space-y-1">
                <p className="font-medium">{order.customer.name}</p>
                {order.customer.document && (
                  <p className="text-muted-foreground">
                    {documentKind(order.customer.document)}{' '}
                    {formatDocument(order.customer.document)}
                  </p>
                )}
                {order.customer.stateRegistration && (
                  <p className="text-muted-foreground">
                    {order.customer.stateRegistration === 'ISENTO'
                      ? 'Contribuinte isento de IE'
                      : `IE ${order.customer.stateRegistration}`}
                  </p>
                )}
                {order.customer.phone && <p>{order.customer.phone}</p>}
                {order.customer.email && <p className="break-all">{order.customer.email}</p>}
              </div>
              {order.shippingAddress ? (
                <AddressBlock title="Entrega" address={order.shippingAddress} />
              ) : (
                <p className="text-muted-foreground">Sem endereço de entrega.</p>
              )}
              {order.billingAddress && (
                <AddressBlock title="Faturamento" address={order.billingAddress} />
              )}
              {order.notes && (
                <p className="border-t pt-3 whitespace-pre-line text-muted-foreground">
                  {order.notes}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Histórico</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-4 border-l pl-5">
                {[...order.statusHistory].reverse().map((h, i) => (
                  <li key={`${h.status}-${h.at}-${i}`} className="relative">
                    <span
                      className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border-2 border-background bg-primary"
                      aria-hidden
                    />
                    <p className="text-sm font-medium">{STATUS_LABELS[h.status]}</p>
                    <time className="text-xs text-muted-foreground" dateTime={h.at}>
                      {dateTime.format(new Date(h.at))}
                    </time>
                    {h.note && <p className="mt-0.5 text-sm break-words">{h.note}</p>}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>

      <EditCustomerDialog order={order} open={editingCustomer} onOpenChange={setEditingCustomer} />
      <StatusDialog
        key={prompt?.to ?? 'none'}
        action={prompt}
        pending={!!pending}
        onCancel={() => setPrompt(null)}
        onConfirm={(note, paymentMethod) =>
          prompt && void changeStatus(prompt.to, note, paymentMethod)
        }
        warning={
          prompt?.to === 'cancelled' && activeInvoice
            ? `Este pedido tem a ${invoiceTitle(activeInvoice)} autorizada. Cancelar o pedido não cancela a nota${
                canIssue
                  ? ': em seguida você poderá cancelá-la (o motivo abaixo é aproveitado se tiver ao menos ' +
                    CANCEL_REASON_MIN +
                    ' caracteres).'
                  : '. Peça a quem pode emitir notas para cancelá-la.'
              }`
            : prompt?.to === 'returned' && saleInvoice
              ? `Este pedido tem a ${invoiceTitle(saleInvoice)} autorizada. Registrar a devolução não emite nota${
                  canIssue
                    ? ': em seguida você poderá emitir a nota de devolução.'
                    : '. Peça a quem pode emitir notas para emitir a nota de devolução.'
                }`
              : undefined
        }
      />
      {saleInvoice && returnOverview && (
        <ReturnInvoiceDialog
          key={offerReturn ? 'open' : 'closed'}
          orderId={order.id}
          saleTitle={invoiceTitle(saleInvoice)}
          items={returnOverview.items}
          open={offerReturn}
          onOpenChange={setOfferReturn}
        />
      )}
      {activeInvoice && (
        <CancelInvoiceDialog
          key={cancelInvoiceReason ?? 'closed'}
          orderId={order.id}
          invoice={activeInvoice}
          open={cancelInvoiceReason !== null}
          onOpenChange={(open) => !open && setCancelInvoiceReason(null)}
          defaultReason={cancelInvoiceReason ?? ''}
        />
      )}
    </div>
  )
}

function TotalRow({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <TableRow className="border-0 hover:bg-transparent">
      <TableCell
        colSpan={3}
        className={
          strong ? 'pl-6 text-right font-semibold' : 'pl-6 text-right text-muted-foreground'
        }
      >
        {label}
      </TableCell>
      <TableCell
        className={
          strong
            ? 'pr-6 text-right font-semibold whitespace-nowrap tabular-nums'
            : 'pr-6 text-right whitespace-nowrap text-muted-foreground tabular-nums'
        }
      >
        {formatMoney(value)}
      </TableCell>
    </TableRow>
  )
}

/** O que o status atual significa para o estoque. */
function StockNotice({ order }: { order: OrderDetail }) {
  const channel = isChannelOrder(order)
  if (order.status === 'pending_payment') {
    return (
      <Alert variant="warning">
        <Info />
        <AlertDescription>
          {channel
            ? `Aguardando pagamento no ${CHANNEL_LABELS[order.channel]}: os itens saem do estoque quando o pagamento for aprovado.`
            : 'Aguardando pagamento: os itens só saem do estoque quando você confirmar o pagamento.'}
        </AlertDescription>
      </Alert>
    )
  }
  if (order.stockStatus === 'pending') {
    return (
      <Alert variant="info">
        <LoaderCircle className="animate-spin" />
        <AlertDescription>Verificando o estoque para dar baixa nos itens…</AlertDescription>
      </Alert>
    )
  }
  if (order.stockStatus === 'insufficient') {
    const autoCancelled = order.cancelReason === 'out_of_stock'
    return (
      <Alert variant="destructive">
        <PackageX />
        <AlertTitle>
          {autoCancelled
            ? 'Pedido cancelado automaticamente: produto sem estoque no momento'
            : channel
              ? `Faltou estoque para esta venda do ${CHANNEL_LABELS[order.channel]}`
              : 'Faltou estoque quando o pagamento foi confirmado'}
        </AlertTitle>
        <AlertDescription>
          <ul className="list-disc pl-4">
            {order.stockShortages.map((s) => (
              <li key={s.variantId}>
                <span className="font-mono">{s.sku}</span>: o pedido precisa de {s.requested}, há{' '}
                {s.available} disponíve{s.available === 1 ? 'l' : 'is'}
              </li>
            ))}
          </ul>
          <p>
            Nada saiu do estoque.
            {channel &&
              order.status !== 'cancelled' &&
              ` A venda já aconteceu no ${CHANNEL_LABELS[order.channel]}: reponha o estoque e envie, ou cancele a venda por lá.`}
          </p>
        </AlertDescription>
      </Alert>
    )
  }
  if (order.status === 'cancelled' || order.status === 'returned') {
    if (order.stockStatus !== 'deducted') return null
    return (
      <Alert variant="info">
        <Undo2 />
        <AlertDescription>
          {order.status === 'cancelled' ? 'Pedido cancelado' : 'Pedido devolvido'}: os itens
          voltaram para o estoque.
        </AlertDescription>
      </Alert>
    )
  }
  if (!order.paidAt) return null
  return (
    <Alert variant="success">
      <PackageCheck />
      <AlertDescription>
        Pago em {dateTime.format(new Date(order.paidAt))}
        {order.paymentMethod && <> ({PAYMENT_METHOD_LABELS[order.paymentMethod].toLowerCase()})</>}:
        os itens já saíram do estoque.
      </AlertDescription>
    </Alert>
  )
}

/** Dinheiro a devolver ao cliente (pedido pago e cancelado/devolvido) ou já devolvido. */
function RefundNotice({ order, canRefund }: { order: OrderDetail; canRefund: boolean }) {
  const [open, setOpen] = useState(false)
  if (order.refundStatus === 'refunded' && order.refund) {
    const r = order.refund
    return (
      <Alert variant="info">
        <Undo2 />
        <AlertDescription>
          <p>
            Reembolso de {formatMoney(r.amount)} registrado em{' '}
            {dateTime.format(new Date(r.refundedAt))} (
            {PAYMENT_METHOD_LABELS[r.method].toLowerCase()}
            ).
          </p>
          {r.note && <p>Observação: {r.note}</p>}
        </AlertDescription>
      </Alert>
    )
  }
  if (order.refundStatus !== 'pending') return null
  return (
    <Alert variant="warning">
      <TriangleAlert />
      <AlertTitle>Reembolso pendente</AlertTitle>
      <AlertDescription>
        <p>
          O cliente pagou {formatMoney(order.total)}
          {order.paymentMethod && (
            <> com {PAYMENT_METHOD_LABELS[order.paymentMethod].toLowerCase()}</>
          )}
          . Devolva o valor por fora e registre aqui
          {canRefund ? '.' : ' (peça a quem pode cancelar pedidos).'}
        </p>
        {canRefund && (
          <Button size="sm" variant="outline" className="mt-2" onClick={() => setOpen(true)}>
            Registrar reembolso
          </Button>
        )}
      </AlertDescription>
      {canRefund && (
        <RefundDialog
          key={open ? 'open' : 'closed'}
          order={order}
          open={open}
          onOpenChange={setOpen}
        />
      )}
    </Alert>
  )
}

/** Pedido de canal: o status segue o canal; itens sem cadastro não mexem no estoque. */
function ChannelNotice({ order }: { order: OrderDetail }) {
  if (!isChannelOrder(order)) return null
  const unlinked = unlinkedItems(order)
  const late = lateLinkedItems(order)
  const channel = CHANNEL_LABELS[order.channel]
  if (unlinked.length === 0) {
    return (
      <>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Info className="size-4 shrink-0" />
          Pedido importado do {channel}: o status acompanha o que acontece por lá.
        </p>
        {late.length > 0 && (
          <Alert>
            <Info />
            <AlertDescription>
              {late.length === 1 ? 'Um item foi ligado' : `${late.length} itens foram ligados`} ao
              catálogo depois do pagamento e não saíram do estoque. Se a mercadoria saiu do seu
              estoque, lance a saída na tela de Estoque.
            </AlertDescription>
          </Alert>
        )}
      </>
    )
  }
  return (
    <Alert variant="warning">
      <Link2Off />
      <AlertTitle>
        {unlinked.length === 1
          ? '1 item sem cadastro no catálogo'
          : `${unlinked.length} itens sem cadastro no catálogo`}
      </AlertTitle>
      <AlertDescription>
        <ul className="list-disc pl-4">
          {unlinked.map((item, i) => (
            <li key={`${item.externalItemId}-${i}`}>
              {item.productName}
              {item.sku ? (
                <>
                  {' '}
                  (SKU <span className="font-mono">{item.sku}</span>)
                </>
              ) : (
                ' (anúncio sem SKU)'
              )}
            </li>
          ))}
        </ul>
        <p>
          {unlinked.length === 1 ? 'Esse item não sai' : 'Esses itens não saem'} do estoque. Use
          &quot;Vincular a um produto&quot; no item (os outros pedidos do mesmo anúncio vão junto)
          ou cadastre o produto com esse SKU: o item é ligado sozinho. Para as próximas vendas, use
          no anúncio do {channel} o mesmo SKU do produto.
        </p>
      </AlertDescription>
    </Alert>
  )
}

/** Venda no canal: número, comprador e tarifas. */
function ChannelCard({ order, url }: { order: OrderDetail; url: string | null }) {
  const accounts = useChannelAccounts()
  if (!isChannelOrder(order) || !order.ref) return null
  const fees = order.channelFees
  const accountName = accounts.name(order.channel, order.ref.accountId)
  return (
    <Card>
      <CardHeader>
        <CardTitle>{CHANNEL_LABELS[order.channel]}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {accountName && (
            <>
              <dt className="text-muted-foreground">Conta</dt>
              <dd className="truncate text-right">{accountName}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Venda</dt>
          <dd className="text-right">
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono hover:underline"
              >
                {order.ref.externalId}
                <ExternalLink className="size-3.5" />
              </a>
            ) : (
              <span className="font-mono">{order.ref.externalId}</span>
            )}
          </dd>
          {order.channelBuyer?.nickname && (
            <>
              <dt className="text-muted-foreground">Comprador</dt>
              <dd className="truncate text-right">{order.channelBuyer.nickname}</dd>
            </>
          )}
          {fees && (
            <>
              <dt className="text-muted-foreground">
                {order.channel === 'nuvemshop' ? 'Tarifas do pagamento' : 'Tarifa de venda'}
              </dt>
              <dd className="text-right tabular-nums">{formatMoney(-fees.saleFee)}</dd>
              {fees.shippingCost > 0 && (
                <>
                  <dt className="text-muted-foreground">Frete pago por você</dt>
                  <dd className="text-right tabular-nums">{formatMoney(-fees.shippingCost)}</dd>
                </>
              )}
            </>
          )}
          {order.payout && (
            <>
              {order.payout.refunded > 0 && (
                <>
                  <dt className="text-muted-foreground">Estornado ao comprador</dt>
                  <dd className="text-right tabular-nums">{formatMoney(-order.payout.refunded)}</dd>
                </>
              )}
              <dt className="font-medium">Você recebe</dt>
              <dd className="text-right font-medium tabular-nums">
                {formatMoney(order.payout.net)}
              </dd>
              {!order.payout.releaseDate && !order.payout.released && (
                <>
                  <dt className="text-muted-foreground">Disponível em</dt>
                  <dd className="text-right text-muted-foreground">não informado</dd>
                </>
              )}
              {order.payout.releaseDate && (
                <>
                  <dt className="text-muted-foreground">
                    {order.payout.released
                      ? 'Liberado em'
                      : new Date(order.payout.releaseDate) <= new Date()
                        ? 'Previsto para'
                        : 'Libera em'}
                  </dt>
                  <dd className="text-right">
                    {new Date(order.payout.releaseDate).toLocaleDateString('pt-BR')}
                  </dd>
                </>
              )}
            </>
          )}
        </dl>
        {order.channel === 'mercadolivre' && <OrderClaims orderId={order.ref.externalId} />}
        {order.channel === 'mercadolivre' && order.ref.accountId && (
          <div className="mt-4">
            <ContactBuyerButton mlUserId={order.ref.accountId} orderId={order.ref.externalId} />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

/** Reclamações do comprador nesta venda do ML (acompanhamento; resposta no ML). */
function OrderClaims({ orderId }: { orderId: string }) {
  const claims = useOrderClaims(orderId)
  const items = claims.data ?? []
  if (items.length === 0) return null
  return (
    <div className="mt-4 space-y-2">
      {items.map((c) =>
        c.status === 'opened' ? (
          <Alert key={c.id} variant="destructive">
            <ShieldAlert />
            <AlertTitle>
              {c.stage === 'dispute' ? 'Em mediação no Mercado Livre' : 'Reclamação aberta'}
            </AlertTitle>
            <AlertDescription>
              <p>
                {[c.reasonText ?? claimTypeLabel(c.type), claimStageLabel(c.stage)]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <Link to="/mensagens?aba=reclamacoes" className="underline underline-offset-2">
                Ver reclamação
              </Link>
            </AlertDescription>
          </Alert>
        ) : (
          <p key={c.id} className="text-sm text-muted-foreground">
            {claimTypeLabel(c.type)}: {claimOutcome(c)?.toLowerCase()}
          </p>
        ),
      )}
    </div>
  )
}

/** Carrinho do canal: os outros pedidos que o comprador fez junto com este. */
function GroupCard({ order }: { order: OrderDetail }) {
  if (order.group.length === 0) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingCart className="size-4" aria-hidden />
          Carrinho
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          Comprado junto com {order.group.length === 1 ? 'outro pedido' : 'outros pedidos'}. No{' '}
          {CHANNEL_LABELS[order.channel]} eles costumam sair no mesmo envio.
        </p>
        <ul className="space-y-2">
          {order.group.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <Link to={`/pedidos/${o.id}`} className="font-medium hover:underline">
                  #{o.number}
                </Link>
                <p className="truncate text-xs text-muted-foreground">
                  {o.firstItem.productName}
                  {o.otherItems > 0 && ` +${o.otherItems}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <OrderStatusBadge status={o.status} />
                <span className="tabular-nums">{formatMoney(o.total)}</span>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function ChannelItemLink({
  order,
  externalItemId,
}: {
  order: OrderDetail
  externalItemId: string | null
}) {
  const url = channelItemUrl(order, externalItemId)
  if (!url) return null
  return (
    <>
      {' · '}
      <a href={url} target="_blank" rel="noreferrer" className="hover:underline">
        {externalItemId}
      </a>
    </>
  )
}

function StatusDialog({
  action,
  pending,
  onCancel,
  onConfirm,
  warning,
}: {
  action: StatusAction | null
  pending: boolean
  onCancel: () => void
  onConfirm: (note: string, paymentMethod?: PaymentMethod) => void
  /** Aviso extra (ex.: o pedido tem NF-e autorizada). */
  warning?: string
}) {
  const [note, setNote] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null)
  const prompt = action ? NOTE_PROMPT[action.to] : undefined
  const askPayment = action?.to === 'paid'
  return (
    <Dialog open={!!action} onOpenChange={(open) => !open && !pending && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{action?.label}?</DialogTitle>
          <DialogDescription>
            {action?.confirm ?? 'O status do pedido será atualizado.'}
          </DialogDescription>
        </DialogHeader>
        {warning && (
          <Alert>
            <TriangleAlert />
            <AlertDescription>{warning}</AlertDescription>
          </Alert>
        )}
        {askPayment && (
          <Field>
            <FieldLabel htmlFor="status-payment">Forma de pagamento</FieldLabel>
            <PaymentMethodSelect
              id="status-payment"
              value={paymentMethod}
              onChange={setPaymentMethod}
            />
          </Field>
        )}
        {prompt && (
          <Field>
            <FieldLabel htmlFor="status-note">{prompt.label}</FieldLabel>
            <Textarea
              id="status-note"
              rows={2}
              maxLength={500}
              placeholder={prompt.placeholder}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={pending}>
            Voltar
          </Button>
          <Button
            variant={action?.destructive ? 'destructive' : 'default'}
            disabled={pending || (askPayment && !paymentMethod)}
            onClick={() => onConfirm(note, paymentMethod ?? undefined)}
          >
            {pending && <LoaderCircle className="animate-spin" />}
            {action?.label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** 12345678909 -> 123.456.789-09; 14 dígitos -> 12.345.678/0001-90. */
function AddressBlock({ title, address }: { title: string; address: PostalAddress }) {
  const [first, second] = addressLines(address)
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-medium text-muted-foreground uppercase">{title}</p>
      <p>{first}</p>
      <p className="text-muted-foreground">{second}</p>
    </div>
  )
}
