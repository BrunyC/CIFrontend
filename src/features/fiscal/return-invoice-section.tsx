import { useQueryClient } from '@tanstack/react-query'
import { Download, LoaderCircle, Undo2, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import { formatMoney } from '@/lib/money'
import { downloadBase64 } from '@/features/shipping/shipping'
import { finishedNow, formatAccessKey, INVOICE_STATUS_LABELS, invoiceTitle } from './invoice'
import { nfeApi } from './nfe-api'
import { ReturnInvoiceDialog } from './return-invoice-dialog'
import { StuckNotice } from './stuck-notice'
import { useOrderReturn, useOrderRecheck } from './use-invoice'

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/**
 * Nota de devolução da venda (dentro do cartão da nota): aparece quando já dá
 * para emitir (mercadoria enviada ou prazo de cancelar encerrado) ou quando
 * já foi pedida.
 */
export function ReturnInvoiceSection({
  orderId,
  saleTitle,
  canIssue,
}: {
  orderId: string
  saleTitle: string
  canIssue: boolean
}) {
  const queryClient = useQueryClient()
  const query = useOrderReturn(orderId, true)
  const recheck = useOrderRecheck(orderId)
  const [open, setOpen] = useState(false)
  const [downloading, setDownloading] = useState<'xml' | 'danfe' | null>(null)
  const overview = query.data
  const invoice = overview?.invoice ?? null

  // Avisa quando a emissão termina.
  const lastStatus = useRef(invoice?.status)
  useEffect(() => {
    const done = finishedNow(lastStatus.current, invoice)
    lastStatus.current = invoice?.status
    if (!done) return
    void queryClient.invalidateQueries({ queryKey: ['nfe-pending'] })
    if (done.status === 'authorized') {
      toast.success(`Nota de devolução (${invoiceTitle(done)}) autorizada`)
    } else {
      toast.error(`Nota de devolução rejeitada: ${done.rejection?.message ?? 'veja o motivo'}`)
    }
  }, [invoice, queryClient])

  async function download(kind: 'xml' | 'danfe') {
    setDownloading(kind)
    try {
      const file = await nfeApi.returnFile(orderId, kind)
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

  if (!overview || (!invoice && !overview.check.allowed)) return null
  const canRequest =
    canIssue &&
    overview.check.allowed &&
    overview.items.length > 0 &&
    (invoice === null || invoice.status === 'rejected')

  return (
    <div className="space-y-3 border-t pt-4">
      <p className="flex items-center gap-2 font-medium">
        <Undo2 className="size-4" aria-hidden />
        Nota de devolução
        {invoice && (
          <Badge variant={invoice.status === 'rejected' ? 'destructive' : 'secondary'}>
            {INVOICE_STATUS_LABELS[invoice.status]}
          </Badge>
        )}
      </p>

      {!invoice && (
        <p className="text-muted-foreground">
          A mercadoria voltou? A nota de devolução (entrada) desfaz a venda da {saleTitle}
          {canIssue ? '.' : ' (peça a quem pode emitir notas).'}
        </p>
      )}

      {invoice?.status === 'processing' && (
        <p className="flex items-center gap-2 text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
          {invoiceTitle(invoice)}: enviando para autorização…
        </p>
      )}
      {invoice?.status === 'processing' && invoice.stuck && (
        <StuckNotice what="A nota de devolução" onRecheck={canIssue ? recheck : undefined} />
      )}

      {invoice?.status === 'rejected' && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            <p>
              {invoiceTitle(invoice)} rejeitada
              {invoice.rejection && <> (código {invoice.rejection.code})</>}:{' '}
              {invoice.rejection?.message ?? 'motivo não informado'}
            </p>
            <p>Corrija e emita de novo: o número continua o mesmo.</p>
          </AlertDescription>
        </Alert>
      )}

      {invoice?.status === 'authorized' && (
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Nota</dt>
            <dd className="font-medium">
              {invoiceTitle(invoice)}
              {invoice.total !== null && (
                <span className="font-normal text-muted-foreground">
                  {' '}
                  · {formatMoney(invoice.total)}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Autorizada em</dt>
            <dd className="font-medium">
              {invoice.authorizedAt ? dateTime.format(new Date(invoice.authorizedAt)) : '—'}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Itens devolvidos</dt>
            <dd>
              {invoice.items.map((i) => `${i.quantity} ${i.unit} ${i.description}`).join(' · ')}
            </dd>
          </div>
          {invoice.accessKey && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted-foreground">Chave de acesso</dt>
              <dd className="font-mono break-all">{formatAccessKey(invoice.accessKey)}</dd>
            </div>
          )}
        </dl>
      )}

      {(canRequest || invoice?.hasFiles) && (
        <div className="flex flex-wrap gap-2">
          {invoice?.hasFiles &&
            (['danfe', 'xml'] as const).map((kind) => (
              <Button
                key={kind}
                variant="outline"
                size="sm"
                disabled={downloading !== null}
                onClick={() => void download(kind)}
              >
                {downloading === kind ? <LoaderCircle className="animate-spin" /> : <Download />}
                {kind === 'danfe' ? 'DANFE da devolução' : 'XML da devolução'}
              </Button>
            ))}
          {canRequest && (
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
              <Undo2 />
              {invoice?.status === 'rejected' ? 'Emitir de novo' : 'Emitir nota de devolução'}
            </Button>
          )}
        </div>
      )}

      {canRequest && (
        <ReturnInvoiceDialog
          key={open ? 'open' : 'closed'}
          orderId={orderId}
          saleTitle={saleTitle}
          items={overview.items}
          open={open}
          onOpenChange={setOpen}
        />
      )}
    </div>
  )
}
