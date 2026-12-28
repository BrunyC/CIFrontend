import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Download,
  FileUp,
  Link2,
  LoaderCircle,
  Plus,
  RotateCw,
  Undo2,
  TriangleAlert,
  X,
} from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { formatDocument } from '@/lib/brazil'
import { date, dateTime } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { useCan } from '@/features/auth/permissions'
import { ProductPicker } from '@/features/orders/product-picker'
import { downloadBase64 } from '@/features/shipping/shipping'
import { CancelInvoiceDialog } from './cancel-invoice-dialog'
import { INVOICE_POLL_MS, INVOICE_STATUS_LABELS, invoiceTitle } from './invoice'
import { InvoiceCorrectionSection, type CorrectionActions } from './invoice-correction-section'
import {
  purchaseReturnApi,
  type PurchasePurpose,
  type PurchaseReturnFileKind,
  type PurchaseReturnPreview,
  type PurchaseReturnView,
  type PurchaseShippingMode,
} from './purchase-return-api'
import {
  choiceErrors,
  hasProcessing,
  initialChoices,
  purchaseCancelState,
  PURPOSE_LABELS,
  PURPOSES,
  taxNotes,
  quantityText,
  retryInput,
  selectable,
  SHIPPING_MODE_LABELS,
  SHIPPING_MODES,
  toInput,
  type ItemChoice,
} from './purchase-return'
import { StuckNotice } from './stuck-notice'

const listKey = (page: number) => ['purchase-returns', page] as const

/**
 * Devolução de compra: NF-e de saída para o fornecedor, a partir do XML da
 * nota dele. Ao autorizar, os itens ligados a um produto saem do estoque.
 */
export function PurchaseReturnsTab() {
  const canIssue = useCan('invoices.issue')
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const list = useQuery({
    queryKey: listKey(page),
    queryFn: ({ signal }) => purchaseReturnApi.list(page, signal),
    refetchInterval: (query) => (hasProcessing(query.state.data?.items) ? INVOICE_POLL_MS : false),
  })
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1

  return (
    <Card>
      <CardHeader>
        <CardTitle>Devolução de compra</CardTitle>
        <CardDescription>
          Mercadoria que volta para o fornecedor. Envie o XML da nota de compra, escolha o que volta
          e a plataforma emite a nota referenciando a dele. Os itens ligados a um produto saem do
          estoque quando a nota é autorizada.
        </CardDescription>
        {canIssue && (
          <CardAction>
            <Button onClick={() => setCreating(true)}>
              <Plus />
              Nova devolução
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {list.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : list.isError ? (
          <p className="text-sm text-destructive">
            {list.error instanceof ApiError
              ? list.error.message
              : 'Não foi possível carregar as devoluções.'}
          </p>
        ) : list.data.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma devolução de compra ainda.</p>
        ) : (
          <ul className="divide-y">
            {list.data.items.map((r) => (
              <PurchaseReturnRow key={r.id} item={r} canIssue={canIssue} />
            ))}
          </ul>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-end gap-2 text-sm">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Anterior
            </Button>
            <span className="text-muted-foreground">
              Página {page} de {pages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pages}
              onClick={() => setPage(page + 1)}
            >
              Próxima
            </Button>
          </div>
        )}
      </CardContent>
      {creating && <NewPurchaseReturnDialog onClose={() => setCreating(false)} />}
    </Card>
  )
}

function useRefreshList() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['purchase-returns'] })
}

function PurchaseReturnRow({ item, canIssue }: { item: PurchaseReturnView; canIssue: boolean }) {
  const refresh = useRefreshList()
  const [busy, setBusy] = useState<PurchaseReturnFileKind | 'retry' | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const cancel = purchaseCancelState(item)
  const cancellation = item.cancellation
  const corrections: CorrectionActions = {
    correct: async (text) => {
      try {
        await purchaseReturnApi.correct(item.id, text)
      } finally {
        void refresh()
      }
    },
    file: (sequence, format) => purchaseReturnApi.correctionFile(item.id, sequence, format),
    recheck: () => purchaseReturnApi.recheck(item.id).finally(refresh),
  }

  async function download(kind: PurchaseReturnFileKind) {
    setBusy(kind)
    try {
      const file = await purchaseReturnApi.file(item.id, kind)
      downloadBase64({
        filename: file.fileName,
        contentType: file.contentType,
        base64: file.base64,
      })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível baixar o arquivo.')
    } finally {
      setBusy(null)
    }
  }

  async function retry() {
    setBusy('retry')
    try {
      await purchaseReturnApi.retry(item.id, retryInput(item))
      toast.success('Devolução enviada de novo para a SEFAZ.')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível emitir de novo.')
    } finally {
      setBusy(null)
      void refresh()
    }
  }

  return (
    <li className="space-y-1 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">{invoiceTitle(item)}</span>
        <Badge
          variant={
            item.status === 'rejected' || item.status === 'denied'
              ? 'destructive'
              : item.status === 'authorized'
                ? 'secondary'
                : 'outline'
          }
        >
          {item.status === 'processing' && <LoaderCircle className="animate-spin" />}
          {INVOICE_STATUS_LABELS[item.status]}
        </Badge>
        {item.environment === 'homologation' && <Badge variant="outline">Homologação</Badge>}
        <span className="text-muted-foreground">
          {dateTime.format(new Date(item.authorizedAt ?? item.requestedAt))}
        </span>
        {item.total !== null && (
          <span className="ml-auto font-medium">{formatMoney(item.total)}</span>
        )}
      </div>
      <p className="text-muted-foreground">
        Para {item.source.supplierName} ({formatDocument(item.source.supplierDocument)}) · NF-e nº{' '}
        {item.source.number} de {date.format(new Date(item.source.issuedAt))}
      </p>
      <p>
        {item.items
          .map(
            (i) =>
              `${quantityText(i.quantity)} ${i.unit} ${i.description}${i.sku ? ` (${i.sku})` : ''}`,
          )
          .join('; ')}
      </p>
      {item.stockRequested && (
        <p className="text-muted-foreground">
          {item.status === 'cancelled'
            ? 'Cancelada: os itens ligados a produtos voltaram ao estoque.'
            : 'Itens ligados a produtos saíram do estoque.'}
        </p>
      )}
      {cancel.kind === 'processing' && (
        <p className="flex items-center gap-2 text-muted-foreground">
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
          Cancelando na SEFAZ…
        </p>
      )}
      {cancellation?.status === 'processing' && cancellation.stuck && (
        <StuckNotice what="O cancelamento" onRecheck={canIssue ? corrections.recheck : undefined} />
      )}
      {cancellation?.status === 'refused' && cancellation.refusal && (
        <p className="text-destructive">
          Cancelamento recusado (código {cancellation.refusal.code}): {cancellation.refusal.message}
        </p>
      )}
      {cancellation?.status === 'done' && cancellation.cancelledAt && (
        <p className="text-muted-foreground">
          Cancelada em {dateTime.format(new Date(cancellation.cancelledAt))}
          {cancellation.protocol && <> · protocolo {cancellation.protocol}</>} · motivo:{' '}
          {cancellation.reason}
        </p>
      )}
      {item.status === 'processing' && item.stuck && (
        <StuckNotice
          what="A emissão"
          onRecheck={
            canIssue ? () => purchaseReturnApi.recheck(item.id).finally(refresh) : undefined
          }
        />
      )}
      {item.rejection && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-destructive">
            {item.status === 'denied' ? 'Uso denegado' : 'Rejeitada'} (código {item.rejection.code}
            ): {item.rejection.message}
          </p>
          {canIssue && item.status === 'rejected' && (
            <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void retry()}>
              {busy === 'retry' ? <LoaderCircle className="animate-spin" /> : <RotateCw />}
              Emitir de novo
            </Button>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        {item.hasFiles && (
          <Button
            size="sm"
            variant="outline"
            disabled={!!busy}
            onClick={() => void download('xml')}
          >
            {busy === 'xml' ? <LoaderCircle className="animate-spin" /> : <Download />}
            XML
          </Button>
        )}
        {item.hasFiles && item.hasDanfe && (
          <Button
            size="sm"
            variant="outline"
            disabled={!!busy}
            onClick={() => void download('danfe')}
          >
            {busy === 'danfe' ? <LoaderCircle className="animate-spin" /> : <Download />}
            DANFE
          </Button>
        )}
        {cancellation?.hasXml && (
          <Button
            size="sm"
            variant="outline"
            disabled={!!busy}
            onClick={() => void download('cancelamento')}
          >
            {busy === 'cancelamento' ? <LoaderCircle className="animate-spin" /> : <Download />}
            XML do cancelamento
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={!!busy}
          onClick={() => void download('fornecedor')}
        >
          {busy === 'fornecedor' ? <LoaderCircle className="animate-spin" /> : <Download />}
          XML do fornecedor
        </Button>
        {canIssue && cancel.kind === 'available' && (
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto text-destructive"
            disabled={!!busy}
            onClick={() => setCancelling(true)}
          >
            <Undo2 />
            Cancelar
          </Button>
        )}
      </div>
      {cancel.kind === 'available' && (
        <p className="text-xs text-muted-foreground">
          Dá para cancelar até {dateTime.format(cancel.deadline)}, só se a mercadoria não saiu para
          o fornecedor.
        </p>
      )}
      {cancel.kind === 'busy' && (
        <p className="text-xs text-muted-foreground">
          Uma carta de correção está indo para a SEFAZ: o cancelamento fica disponível quando ela
          terminar.
        </p>
      )}
      {item.status === 'authorized' && (
        <InvoiceCorrectionSection
          orderId=""
          invoice={item}
          canCorrect={canIssue}
          actions={corrections}
          hint="Corrige erro que não mexe em valores, impostos, quantidades, fornecedor nem datas (ex.: endereço, descrição do produto, transportadora)."
        />
      )}
      {cancel.kind === 'available' && cancelling && (
        <CancelInvoiceDialog
          orderId=""
          invoice={item}
          open={cancelling}
          onOpenChange={setCancelling}
          placeholder="Ex.: mercadoria não saiu, o fornecedor recusou a devolução"
          notice={
            <p className="rounded-md bg-muted p-2 text-xs text-muted-foreground">
              Cancele só se a mercadoria não saiu para o fornecedor. Cancelada, os itens ligados a
              produtos voltam ao estoque e as quantidades podem ser devolvidas de novo.
            </p>
          }
          onSubmit={async (reason) => {
            try {
              await purchaseReturnApi.cancel(item.id, reason)
            } finally {
              void refresh()
            }
          }}
        />
      )}
    </li>
  )
}

/** Limite de tamanho do XML (o envio vai até 2 MB). */
const MAX_FILE_BYTES = 1_500_000

/**
 * Nova devolução: escolhe o XML da nota do fornecedor, confere o que pode
 * voltar, liga os itens aos produtos (estoque) e emite.
 */
function NewPurchaseReturnDialog({ onClose }: { onClose: () => void }) {
  const refresh = useRefreshList()
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [xml, setXml] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [preview, setPreview] = useState<PurchaseReturnPreview | null>(null)
  const [choices, setChoices] = useState<ItemChoice[]>([])
  const [purpose, setPurpose] = useState<PurchasePurpose>('resale')
  const [shippingMode, setShippingMode] = useState<PurchaseShippingMode>(0)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onFile(file: File) {
    setError(null)
    if (file.size > MAX_FILE_BYTES) {
      setError('Arquivo grande demais para uma NF-e.')
      return
    }
    setReading(true)
    try {
      const text = await file.text()
      const result = await purchaseReturnApi.preview(text)
      setXml(text)
      setPreview(result)
      setChoices(initialChoices(result.items))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível ler o arquivo.')
    } finally {
      setReading(false)
    }
  }

  const errors = preview ? choiceErrors(preview.items, choices, purpose) : new Map<number, string>()
  const selected = choices.filter((c) => c.selected)
  const blocked = !preview || preview.issues.length > 0
  const canSend = !blocked && selected.length > 0 && errors.size === 0 && !sending

  function update(position: number, change: Partial<ItemChoice>) {
    setChoices((list) => list.map((c) => (c.position === position ? { ...c, ...change } : c)))
  }

  async function submit() {
    if (!xml || !canSend) return
    setSending(true)
    setError(null)
    try {
      await purchaseReturnApi.issue(xml, toInput(purpose, shippingMode, choices))
      toast.success('Devolução de compra enviada para a SEFAZ.')
      void refresh()
      onClose()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível emitir a devolução.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !sending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Nova devolução de compra</DialogTitle>
          <DialogDescription>
            Envie o XML autorizado da nota que o fornecedor emitiu para a sua empresa.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <label
              htmlFor={inputId}
              className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed p-4 text-sm hover:bg-muted/50"
            >
              {reading ? (
                <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
              ) : (
                <FileUp className="size-5 text-muted-foreground" />
              )}
              <span>
                {reading
                  ? 'Lendo a nota...'
                  : preview
                    ? 'Escolher outro XML'
                    : 'Escolher o XML da nota do fornecedor (.xml)'}
              </span>
            </label>
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              accept=".xml,application/xml,text/xml"
              className="sr-only"
              disabled={reading || sending}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (inputRef.current) inputRef.current.value = ''
                if (file) void onFile(file)
              }}
            />
          </div>

          {preview && (
            <>
              <div className="space-y-1 rounded-md border p-3 text-sm">
                <p className="font-medium">
                  {preview.source.supplier.legalName} ·{' '}
                  {formatDocument(preview.source.supplier.document)}
                </p>
                <p className="text-muted-foreground">
                  {preview.source.supplier.city}/{preview.source.supplier.state}
                  {preview.source.supplier.stateRegistration &&
                    ` · IE ${preview.source.supplier.stateRegistration}`}{' '}
                  · {preview.interstate ? 'outro estado' : 'mesmo estado'}
                </p>
                <p>
                  NF-e nº {preview.source.number}, série {preview.source.series}, de{' '}
                  {date.format(new Date(preview.source.issuedAt))} ·{' '}
                  {formatMoney(preview.source.total)}
                  {preview.source.homologation && ' · homologação (sem valor fiscal)'}
                </p>
                {preview.returns.length > 0 && (
                  <p className="text-muted-foreground">
                    Esta nota já tem{' '}
                    {preview.returns.length === 1
                      ? '1 devolução'
                      : `${preview.returns.length} devoluções`}
                    : só o que ainda não voltou pode ser escolhido.
                  </p>
                )}
              </div>

              {preview.issues.length > 0 && (
                <Alert variant="destructive">
                  <TriangleAlert />
                  <AlertDescription>
                    <ul className="list-disc pl-4">
                      {preview.issues.map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="purchase-purpose">
                    Para que a mercadoria foi comprada
                  </FieldLabel>
                  <Select value={purpose} onValueChange={(v) => setPurpose(v as PurchasePurpose)}>
                    <SelectTrigger id="purchase-purpose" className="w-full min-w-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PURPOSES.map((p) => (
                        <SelectItem key={p} value={p}>
                          {PURPOSE_LABELS[p]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldDescription>Define o CFOP da devolução.</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="purchase-shipping">Transporte</FieldLabel>
                  <Select
                    value={String(shippingMode)}
                    onValueChange={(v) => setShippingMode(Number(v) as PurchaseShippingMode)}
                  >
                    <SelectTrigger id="purchase-shipping" className="w-full min-w-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SHIPPING_MODES.map((m) => (
                        <SelectItem key={m} value={String(m)}>
                          {SHIPPING_MODE_LABELS[m]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              <ul className="divide-y rounded-md border">
                {preview.items.map((item) => {
                  const choice = choices.find((c) => c.position === item.position)
                  if (!choice) return null
                  const can = selectable(item)
                  const fieldId = `purchase-item-${item.position}`
                  return (
                    <li key={item.position} className="space-y-2 p-3 text-sm">
                      <div className="flex items-start gap-3">
                        <Checkbox
                          id={fieldId}
                          className="mt-0.5"
                          checked={choice.selected}
                          disabled={!can || blocked}
                          onCheckedChange={(v) => update(item.position, { selected: v === true })}
                        />
                        <label htmlFor={fieldId} className="min-w-0 flex-1">
                          <span className="font-medium">
                            {item.position}. {item.description}
                          </span>
                          <span className="block text-muted-foreground">
                            Código {item.code} · comprado {quantityText(item.bought)} {item.unit} ·{' '}
                            {formatMoney(item.unitPrice)} cada
                            {item.returned > 0 && ` · já voltou ${quantityText(item.returned)}`}
                          </span>
                        </label>
                      </div>
                      {item.blockers.map((b) => (
                        <p key={b} className="pl-7 text-destructive">
                          Este item {b}.
                        </p>
                      ))}
                      {item.blockers.length === 0 &&
                        taxNotes(item).map((note) => (
                          <p key={note} className="pl-7 text-muted-foreground">
                            {note}
                          </p>
                        ))}
                      {item.quantity === 0 && item.blockers.length === 0 && (
                        <p className="pl-7 text-muted-foreground">Já voltou inteiro.</p>
                      )}
                      {choice.selected && (
                        <div className="flex flex-wrap items-start gap-3 pl-7">
                          <Field className="w-32">
                            <FieldLabel htmlFor={`${fieldId}-qty`}>Quantidade</FieldLabel>
                            <Input
                              id={`${fieldId}-qty`}
                              inputMode="decimal"
                              value={choice.quantity}
                              aria-invalid={errors.has(item.position)}
                              onChange={(e) => update(item.position, { quantity: e.target.value })}
                            />
                          </Field>
                          <div className="space-y-1">
                            <span className="text-sm font-medium">Produto no estoque</span>
                            <div className="flex flex-wrap items-center gap-2">
                              {choice.product ? (
                                <>
                                  <Badge variant="secondary">
                                    {choice.product.sku} · {choice.product.name}
                                  </Badge>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    aria-label="Tirar a ligação com o produto"
                                    onClick={() => update(item.position, { product: null })}
                                  >
                                    <X />
                                  </Button>
                                </>
                              ) : (
                                <span className="text-muted-foreground">
                                  Sem ligação: não mexe no estoque.
                                </span>
                              )}
                              <ProductPicker
                                size="sm"
                                onSelect={(v) =>
                                  update(item.position, {
                                    product: {
                                      variantId: v.variantId,
                                      sku: v.sku,
                                      name: v.productName,
                                    },
                                  })
                                }
                              >
                                <Link2 />
                                {choice.product ? 'Trocar' : 'Ligar a um produto'}
                              </ProductPicker>
                            </div>
                          </div>
                          {errors.has(item.position) && (
                            <p className="basis-full text-destructive">
                              {errors.get(item.position)}
                            </p>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={sending} onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!canSend} onClick={() => void submit()}>
            {sending && <LoaderCircle className="animate-spin" />}
            Emitir devolução
            {selected.length > 0 &&
              ` (${selected.length} ${selected.length === 1 ? 'item' : 'itens'})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
