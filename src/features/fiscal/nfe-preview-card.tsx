import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Ban,
  CircleCheck,
  Download,
  FileText,
  Info as InfoIcon,
  LoaderCircle,
  Send,
  TriangleAlert,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { ApiError } from '@/lib/api'
import { formatDocument } from '@/lib/brazil'
import { formatMoney } from '@/lib/money'
import { ORIGINS } from '@/features/catalog/product-form'
import { addressLines } from '@/features/orders/recipient'
import type { OrderDetail, PostalAddress } from '@/features/orders/orders-api'
import { useCan } from '@/features/auth/permissions'
import { downloadBase64 } from '@/features/shipping/shipping'
import { dateTime } from '@/lib/dates'
import { CancelInvoiceDialog } from './cancel-invoice-dialog'
import { saleInfo } from './sale-info'
import {
  cancelFinishedNow,
  cancelState,
  canRequestIssue,
  finishedNow,
  formatAccessKey,
  INVOICE_STATUS_LABELS,
  invoiceFiles,
  invoiceTitle,
  type CancelState,
} from './invoice'
import {
  nfeApi,
  type InvoiceFileKind,
  type InvoiceView,
  type NfeIssue,
  type NfePreview,
} from './nfe-api'
import { NfeIssueList } from './nfe-issue-list'
import { ItemDiscountLine } from './item-discount-line'
import { PaymentMethodLine } from './payment-method-line'
import { InvoiceCorrectionSection } from './invoice-correction-section'
import { ReturnInvoiceSection } from './return-invoice-section'
import { StuckNotice } from './stuck-notice'
import { invoiceKey, useOrderInvoice, useOrderRecheck } from './use-invoice'

const nfePreviewKey = (orderId: string, version: number) =>
  ['nfe-preview', orderId, version] as const

/** Pedido cancelado ou devolvido: não leva nota nova (só mostra a que já tem). */
const CLOSED = new Set<OrderDetail['status']>(['cancelled', 'returned'])

/**
 * NF-e do pedido: a prévia (o que a nota leva e o que falta), a emissão e,
 * depois de autorizada, a chave, os arquivos (XML e DANFE) e o cancelamento.
 */
export function NfePreviewCard({ order }: { order: OrderDetail }) {
  const [open, setOpen] = useState(false)
  const [issuing, setIssuing] = useState(false)
  const canIssue = useCan('invoices.issue')
  const queryClient = useQueryClient()
  const invoiceQuery = useOrderInvoice(order.id)
  const invoice = invoiceQuery.data?.invoice ?? null
  const authorized = invoice?.status === 'authorized'
  const closed = CLOSED.has(order.status)
  const query = useQuery({
    // A versão muda a cada alteração do pedido (cliente corrigido etc.).
    queryKey: nfePreviewKey(order.id, order.version),
    queryFn: ({ signal }) => nfeApi.preview(order.id, signal),
    enabled: !authorized && !closed,
  })
  const preview = authorized || closed ? undefined : query.data

  // Avisa quando a emissão termina e atualiza o que depende dela.
  const lastStatus = useRef(invoice?.status)
  useEffect(() => {
    const done = finishedNow(lastStatus.current, invoice)
    lastStatus.current = invoice?.status
    if (!done) return
    void queryClient.invalidateQueries({ queryKey: ['nfe-pending'] })
    void queryClient.invalidateQueries({ queryKey: ['nfe-preview', order.id] })
    if (done.status === 'authorized') toast.success(`${invoiceTitle(done)} autorizada`)
    else
      toast.error(`${invoiceTitle(done)} rejeitada: ${done.rejection?.message ?? 'veja o motivo'}`)
  }, [invoice, order.id, queryClient])

  // Avisa quando o cancelamento termina.
  const lastInvoice = useRef(invoice)
  useEffect(() => {
    const done = cancelFinishedNow(lastInvoice.current, invoice)
    lastInvoice.current = invoice
    if (!done) return
    void queryClient.invalidateQueries({ queryKey: ['nfe-pending'] })
    void queryClient.invalidateQueries({ queryKey: ['nfe-preview', order.id] })
    if (done.status === 'cancelled') toast.success(`${invoiceTitle(done)} cancelada`)
    else
      toast.error(
        `Cancelamento recusado: ${done.cancellation?.refusal?.message ?? 'veja o motivo'}`,
      )
  }, [invoice, order.id, queryClient])

  async function issue() {
    setIssuing(true)
    try {
      const res = await nfeApi.issue(order.id)
      queryClient.setQueryData(invoiceKey(order.id), res)
    } catch (err) {
      // 409 (já emitida) ou pendência nova: mostra o estado atual.
      void queryClient.invalidateQueries({ queryKey: invoiceKey(order.id) })
      void queryClient.invalidateQueries({ queryKey: ['nfe-preview', order.id] })
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível emitir a nota.')
    } finally {
      setIssuing(false)
    }
  }

  const issueButton = canIssue && preview && canRequestIssue(invoice, preview.ready) && (
    <Button size="sm" onClick={() => void issue()} disabled={issuing}>
      {issuing ? <LoaderCircle className="animate-spin" /> : <Send />}
      {invoice?.status === 'rejected'
        ? 'Emitir de novo'
        : invoice?.status === 'cancelled' || invoice?.status === 'denied'
          ? 'Emitir nova NF-e'
          : 'Emitir NF-e'}
    </Button>
  )

  // Pedido cancelado ou devolvido sem nota: não há o que mostrar.
  if (closed && invoiceQuery.isSuccess && !invoice) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Nota fiscal
          {invoice && (
            <Badge
              variant={
                invoice.status === 'rejected' || invoice.status === 'denied'
                  ? 'destructive'
                  : invoice.status === 'cancelled'
                    ? 'outline'
                    : 'secondary'
              }
            >
              {invoice.cancellation?.status === 'processing'
                ? 'Cancelando'
                : INVOICE_STATUS_LABELS[invoice.status]}
            </Badge>
          )}
          {invoice?.environment === 'homologation' && (
            <Badge variant="outline" title="Emitida em ambiente de teste">
              Teste, sem valor fiscal
            </Badge>
          )}
        </CardTitle>
        {preview && (
          <CardAction>
            <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
              <FileText />
              Ver prévia
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {invoiceQuery.isError && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>Não foi possível consultar a nota deste pedido.</AlertDescription>
          </Alert>
        )}
        {invoice && (
          <InvoiceStatusBlock
            orderId={order.id}
            invoice={invoice}
            cancel={cancelState(invoice, order.status)}
            canCancel={canIssue}
          />
        )}
        {invoice && (
          <InvoiceCorrectionSection orderId={order.id} invoice={invoice} canCorrect={canIssue} />
        )}
        {invoice && authorized && (
          <ReturnInvoiceSection
            orderId={order.id}
            saleTitle={invoiceTitle(invoice)}
            canIssue={canIssue}
          />
        )}
        {authorized || closed ? null : query.isError ? (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>
              {query.error instanceof ApiError
                ? query.error.message
                : 'Não foi possível montar a prévia da nota.'}
            </AlertDescription>
          </Alert>
        ) : !preview ? (
          <Skeleton className="h-16 w-full" />
        ) : (
          <>
            {invoice?.status === 'processing' ? null : preview.ready ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                  <CircleCheck className="size-4" aria-hidden />
                  {canIssue
                    ? 'Tudo pronto para emitir.'
                    : 'Tudo pronto para emitir (peça a quem pode emitir notas).'}
                </p>
                {issueButton}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-muted-foreground">
                  {preview.issues.length === 1
                    ? 'Falta 1 item para emitir:'
                    : `Faltam ${preview.issues.length} itens para emitir:`}
                </p>
                <NfeIssueList issues={preview.issues} />
              </div>
            )}
            <Warnings issues={preview.warnings} />
            <SummaryLine preview={preview} />
            <PaymentMethodLine
              order={order}
              canChange={canIssue && invoice?.status !== 'processing'}
            />
            <ItemDiscountLine
              order={order}
              canChange={canIssue && invoice?.status !== 'processing'}
            />
          </>
        )}
      </CardContent>
      {preview && <NfePreviewDialog preview={preview} open={open} onOpenChange={setOpen} />}
    </Card>
  )
}

const FILE_LABELS: Record<InvoiceFileKind, string> = {
  danfe: 'DANFE (PDF)',
  xml: 'XML',
  cancelamento: 'XML do cancelamento',
}

/**
 * Situação da nota já pedida: emitindo, rejeitada, autorizada (com os
 * arquivos e o cancelamento) ou cancelada.
 */
function InvoiceStatusBlock({
  orderId,
  invoice,
  cancel,
  canCancel,
}: {
  orderId: string
  invoice: InvoiceView
  cancel: CancelState
  canCancel: boolean
}) {
  const [downloading, setDownloading] = useState<InvoiceFileKind | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const cancellation = invoice.cancellation
  const recheck = useOrderRecheck(orderId)

  async function download(kind: InvoiceFileKind) {
    setDownloading(kind)
    try {
      const file = await nfeApi.file(orderId, kind)
      downloadBase64({
        filename: file.fileName,
        contentType: file.contentType,
        base64: file.base64,
      })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível baixar o arquivo.')
    } finally {
      setDownloading(null)
    }
  }

  if (invoice.status === 'processing') {
    return (
      <div className="space-y-2">
        <p className="flex items-center gap-2 text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
          {invoiceTitle(invoice)}: enviando para autorização…
        </p>
        {invoice.stuck && (
          <StuckNotice what="A emissão" onRecheck={canCancel ? recheck : undefined} />
        )}
      </div>
    )
  }
  if (invoice.status === 'rejected') {
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertDescription>
          <p>
            {invoiceTitle(invoice)} rejeitada
            {invoice.rejection && <> (código {invoice.rejection.code})</>}:{' '}
            {invoice.rejection?.message ?? 'motivo não informado'}
          </p>
          <p>Corrija o que foi apontado e emita de novo: o número da nota continua o mesmo.</p>
        </AlertDescription>
      </Alert>
    )
  }
  const files: InvoiceFileKind[] = [
    ...invoiceFiles(invoice),
    ...(cancellation?.hasXml ? (['cancelamento'] as const) : []),
  ]
  return (
    <div className="space-y-3">
      {invoice.status === 'denied' && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            <p>
              {invoiceTitle(invoice)}: uso denegado pela SEFAZ
              {invoice.rejection && <> (código {invoice.rejection.code})</>}:{' '}
              {invoice.rejection?.message ?? 'motivo não informado'}
            </p>
            <p>
              Há irregularidade no cadastro da empresa ou do cliente na SEFAZ. O número foi
              consumido (não se reaproveita nem se inutiliza) e o XML fica guardado. Regularize o
              cadastro e emita uma nova NF-e, que sai com outro número.
            </p>
          </AlertDescription>
        </Alert>
      )}
      {invoice.status === 'cancelled' && (
        <Alert>
          <Ban />
          <AlertDescription>
            <p>
              {invoiceTitle(invoice)} cancelada
              {cancellation?.cancelledAt && (
                <> em {dateTime.format(new Date(cancellation.cancelledAt))}</>
              )}
              {cancellation?.protocol && <> (protocolo {cancellation.protocol})</>}.
            </p>
            {cancellation?.reason && <p>Motivo: {cancellation.reason}</p>}
          </AlertDescription>
        </Alert>
      )}
      {cancel.kind === 'processing' && (
        <p className="flex items-center gap-2 text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
          Cancelamento enviado para a SEFAZ…
        </p>
      )}
      {cancel.kind === 'processing' && cancellation?.stuck && (
        <StuckNotice what="O cancelamento" onRecheck={canCancel ? recheck : undefined} />
      )}
      {invoice.status === 'authorized' && cancellation?.status === 'refused' && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            <p>
              Cancelamento recusado
              {cancellation.refusal && <> (código {cancellation.refusal.code})</>}:{' '}
              {cancellation.refusal?.message ?? 'motivo não informado'}
            </p>
            {cancel.kind === 'available' && <p>A nota continua válida. Dá para tentar de novo.</p>}
          </AlertDescription>
        </Alert>
      )}
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Nota</dt>
          <dd className="font-medium">{invoiceTitle(invoice)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">
            {invoice.status === 'denied' ? 'Denegada em' : 'Autorizada em'}
          </dt>
          <dd className="font-medium">
            {invoice.authorizedAt ? dateTime.format(new Date(invoice.authorizedAt)) : '—'}
            {invoice.protocol && (
              <span className="font-normal text-muted-foreground">
                {' '}
                · protocolo {invoice.protocol}
              </span>
            )}
          </dd>
        </div>
        {invoice.accessKey && (
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Chave de acesso</dt>
            <dd className="font-mono break-all">{formatAccessKey(invoice.accessKey)}</dd>
          </div>
        )}
      </dl>
      {(files.length > 0 || (canCancel && cancel.kind === 'available')) && (
        <div className="flex flex-wrap gap-2">
          {files.map((kind) => (
            <Button
              key={kind}
              variant="outline"
              size="sm"
              disabled={downloading !== null}
              onClick={() => void download(kind)}
            >
              {downloading === kind ? <LoaderCircle className="animate-spin" /> : <Download />}
              {FILE_LABELS[kind]}
            </Button>
          ))}
          {canCancel && cancel.kind === 'available' && (
            <Button variant="outline" size="sm" onClick={() => setCancelling(true)}>
              <Ban />
              {cancellation?.status === 'refused' ? 'Tentar cancelar de novo' : 'Cancelar nota'}
            </Button>
          )}
        </div>
      )}
      {cancel.kind === 'available' && (
        <p className="text-xs text-muted-foreground">
          Pode ser cancelada até {dateTime.format(cancel.deadline)}, enquanto o pedido não for
          enviado.
        </p>
      )}
      {cancel.kind === 'expired' && (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {cancel.reason === 'shipped'
            ? 'A mercadoria já saiu: a nota não pode mais ser cancelada.'
            : `O prazo para cancelar terminou${cancel.deadline ? ` em ${dateTime.format(cancel.deadline)}` : ''}.`}{' '}
          Para desfazer a venda, emita a nota de devolução.
        </p>
      )}
      {cancel.kind === 'available' && (
        <CancelInvoiceDialog
          orderId={orderId}
          invoice={invoice}
          open={cancelling}
          onOpenChange={setCancelling}
        />
      )}
    </div>
  )
}

function SummaryLine({ preview }: { preview: NfePreview }) {
  return (
    <p className="text-muted-foreground">
      Série {preview.series}, nº {preview.number} · {preview.operationNature}
      {preview.interstate !== null && (
        <> · {preview.interstate ? 'Venda para outro estado' : 'Venda no mesmo estado'}</>
      )}
    </p>
  )
}

const originLabel = (origin: number | null) =>
  origin === null ? '—' : (ORIGINS.find((o) => o.value === String(origin))?.label ?? origin)

/** "IE 123..." ou "Isento de IE"; nada para não contribuinte. */
function recipientIe(stateRegistration: string | null | undefined): string | null {
  if (!stateRegistration) return null
  return stateRegistration === 'ISENTO' ? 'Isento de IE' : `IE ${stateRegistration}`
}

function NfePreviewDialog({
  preview,
  open,
  onOpenChange,
}: {
  preview: NfePreview
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const hasShipping = preview.totals.shipping > 0
  const hasDiscount = preview.totals.discount > 0
  // Colunas antes do valor no rodapé (9 fixas, mais frete e desconto quando há).
  const span = 8 + Number(hasShipping) + Number(hasDiscount)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Prévia da NF-e
            <Badge variant={preview.ready ? 'secondary' : 'outline'}>
              {preview.ready ? 'Pronta' : 'Com pendências'}
            </Badge>
          </DialogTitle>
          <DialogDescription>Como a nota sairia se fosse emitida agora.</DialogDescription>
        </DialogHeader>

        <div className="space-y-6 text-sm">
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-4">
            <Info label="Série" value={String(preview.series)} />
            <Info label="Número" value={String(preview.number)} />
            <Info label="Natureza da operação" value={preview.operationNature} wide />
            <Info
              label="Destino"
              value={
                preview.interstate === null
                  ? 'Depende dos estados da empresa e do cliente'
                  : preview.interstate
                    ? 'Venda para outro estado (CFOP de fora do estado de cada produto)'
                    : 'Venda no mesmo estado (CFOP do estado de cada produto)'
              }
              wide
            />
            {saleInfo(preview).map((line) => (
              <Info key={line.label} label={line.label} value={line.value} wide />
            ))}
          </dl>

          <div className="grid gap-6 sm:grid-cols-2">
            <Party
              title="Emitente"
              name={preview.issuer.legalName}
              document={preview.issuer.document}
              extra={preview.issuer.stateRegistration && `IE ${preview.issuer.stateRegistration}`}
              address={preview.issuer.address}
            />
            <Party
              title="Destinatário"
              name={preview.recipient.name}
              document={preview.recipient.document}
              extra={[recipientIe(preview.recipient.stateRegistration), preview.recipient.email]
                .filter(Boolean)
                .join(' · ')}
              address={preview.recipient.address}
            />
          </div>

          <div className="overflow-x-auto rounded-md border">
            <Table>
              {/* Frete e desconto do pedido divididos entre os itens (como vão na nota). */}
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead>NCM</TableHead>
                  <TableHead>Origem</TableHead>
                  <TableHead>CFOP</TableHead>
                  <TableHead>CSOSN</TableHead>
                  <TableHead title="CST e classificação tributária (cClassTrib)">IBS/CBS</TableHead>
                  <TableHead className="text-right">Qtd.</TableHead>
                  <TableHead className="text-right">Unitário</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  {hasShipping && <TableHead className="text-right">Frete</TableHead>}
                  {hasDiscount && <TableHead className="text-right">Desconto</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.items.map((item) => (
                  <TableRow key={item.position}>
                    <TableCell className="max-w-64">
                      <p className="flex items-center gap-2">
                        <span className="truncate">{item.description}</span>
                        {item.kit && (
                          <Badge
                            variant="secondary"
                            title="O kit sai como um item só, com o NCM e a origem do cadastro do kit"
                          >
                            Kit
                          </Badge>
                        )}
                      </p>
                      {item.sku && (
                        <p className="font-mono text-xs text-muted-foreground">{item.sku}</p>
                      )}
                    </TableCell>
                    <Code value={item.ncm} />
                    <TableCell
                      className="max-w-40 truncate"
                      title={String(originLabel(item.origin))}
                    >
                      {item.origin ?? <Missing />}
                    </TableCell>
                    <Code value={item.cfop} />
                    <Code value={item.csosn} />
                    <Code
                      value={
                        item.ibsCbsCst && item.ibsCbsClassTrib
                          ? `${item.ibsCbsCst} / ${item.ibsCbsClassTrib}`
                          : null
                      }
                    />
                    <TableCell className="text-right tabular-nums">
                      {item.quantity} {item.unit}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {formatMoney(item.unitPrice)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {formatMoney(item.total)}
                    </TableCell>
                    {hasShipping && <Money value={item.shipping} />}
                    {hasDiscount && <Money value={-item.discount} />}
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter className="bg-transparent">
                <Total span={span} label="Produtos" value={preview.totals.products} />
                <Total span={span} label="Frete" value={preview.totals.shipping} />
                {preview.totals.discount > 0 && (
                  <Total span={span} label="Desconto" value={-preview.totals.discount} />
                )}
                <Total span={span} label="Total da nota" value={preview.totals.total} strong />
              </TableFooter>
            </Table>
          </div>

          {(preview.shippingOutside ?? 0) > 0 && (
            <p className="text-muted-foreground">
              O frete de {formatMoney(preview.shippingOutside ?? 0)} pago pelo comprador ao Mercado
              Livre fica fora da nota: no Mercado Envios, o ML contrata o transporte e fica com o
              valor.
            </p>
          )}

          {preview.additionalInfo && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase">
                Informações complementares
              </p>
              <p className="whitespace-pre-line">{preview.additionalInfo}</p>
            </div>
          )}

          {!preview.ready && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase">Pendências</p>
              <NfeIssueList issues={preview.issues} />
            </div>
          )}
          <Warnings issues={preview.warnings} />
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Avisos que ainda não impedem a emissão. */
function Warnings({ issues }: { issues: NfeIssue[] }) {
  if (issues.length === 0) return null
  return (
    <div className="space-y-2">
      <p className="text-muted-foreground">Avisos (ainda não impedem a emissão):</p>
      <NfeIssueList issues={issues} />
    </div>
  )
}

function Info({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  )
}

function Party({
  title,
  name,
  document,
  extra,
  address,
}: {
  title: string
  name: string | null
  document: string | null
  extra?: string | null
  address: PostalAddress | null
}) {
  const lines = address ? addressLines(address) : null
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-medium text-muted-foreground uppercase">{title}</p>
      <p className="font-medium">{name ?? <Missing />}</p>
      <p>{document ? formatDocument(document) : <Missing text="Sem CPF/CNPJ" />}</p>
      {extra && <p className="break-all text-muted-foreground">{extra}</p>}
      {lines ? (
        <>
          <p>{lines[0]}</p>
          <p className="text-muted-foreground">{lines[1]}</p>
        </>
      ) : (
        <Missing text="Sem endereço" />
      )}
    </div>
  )
}

function Code({ value }: { value: string | null }) {
  return <TableCell className="font-mono">{value ?? <Missing />}</TableCell>
}

function Missing({ text = 'Falta' }: { text?: string }) {
  return <span className="text-amber-700 dark:text-amber-400">{text}</span>
}

function Money({ value }: { value: number }) {
  return (
    <TableCell className="text-right whitespace-nowrap tabular-nums">
      {formatMoney(value)}
    </TableCell>
  )
}

function Total({
  label,
  value,
  strong,
  span,
}: {
  label: string
  value: number
  strong?: boolean
  span: number
}) {
  return (
    <TableRow className="border-0 hover:bg-transparent">
      <TableCell colSpan={span} className={strong ? 'text-right font-medium' : 'text-right'}>
        {label}
      </TableCell>
      <TableCell
        className={`text-right whitespace-nowrap tabular-nums ${strong ? 'font-semibold' : ''}`}
      >
        {formatMoney(value)}
      </TableCell>
    </TableRow>
  )
}
