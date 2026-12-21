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
import { dateTime } from '@/lib/dates'
import {
  finishedNow,
  formatAccessKey,
  INVOICE_STATUS_LABELS,
  invoiceFiles,
  invoiceTitle,
} from './invoice'
import { InvoiceCorrectionSection } from './invoice-correction-section'
import { nfeApi, type ReturnInvoiceView } from './nfe-api'
import { canRequestReturn } from './return-invoice'
import { ReturnInvoiceDialog } from './return-invoice-dialog'
import { StuckNotice } from './stuck-notice'
import { useOrderReturn, useOrderRecheck } from './use-invoice'

/** Arquivo sendo baixado: de qual devolução e qual. */
type DownloadTarget = { sequence: number; kind: 'xml' | 'danfe' }

/**
 * Notas de devolução da venda (dentro do cartão da nota): aparece quando já
 * dá para emitir (mercadoria enviada ou prazo de cancelar encerrado) ou
 * quando alguma já foi pedida. Pode haver várias (devoluções parciais): cada
 * uma só leva o que ainda não voltou.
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
  const [downloading, setDownloading] = useState<DownloadTarget | null>(null)
  const overview = query.data
  const invoice = overview?.invoice ?? null
  const returns = overview?.returns ?? []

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

  async function download(target: DownloadTarget) {
    setDownloading(target)
    try {
      const file = await nfeApi.returnFile(orderId, target.kind, target.sequence)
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

  if (!overview || (returns.length === 0 && !overview.check.allowed)) return null
  const canRequest = canIssue && canRequestReturn(overview)
  const rejected = invoice?.status === 'rejected'

  return (
    <div className="space-y-3 border-t pt-4">
      <p className="flex items-center gap-2 font-medium">
        <Undo2 className="size-4" aria-hidden />
        {returns.length > 1 ? 'Notas de devolução' : 'Nota de devolução'}
      </p>

      {returns.length === 0 && (
        <p className="text-muted-foreground">
          A mercadoria voltou? A nota de devolução (entrada) desfaz a venda da {saleTitle}
          {canIssue ? '.' : ' (peça a quem pode emitir notas).'}
        </p>
      )}

      {returns.map((r) => (
        <ReturnEntry
          key={r.sequence}
          orderId={orderId}
          canCorrect={canIssue}
          invoice={r}
          numbered={returns.length > 1}
          downloading={downloading}
          onRecheck={canIssue ? recheck : undefined}
          onDownload={(kind) => void download({ sequence: r.sequence, kind })}
        />
      ))}

      {returns.length > 0 && !overview.check.allowed && overview.check.message && (
        <p className="text-sm text-muted-foreground">{overview.check.message}.</p>
      )}

      {canRequest && (
        <>
          {returns.length > 0 && !rejected && (
            <p className="text-sm text-muted-foreground">
              Voltou mais alguma coisa? Emita outra nota com o que ainda não voltou.
            </p>
          )}
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            <Undo2 />
            {rejected
              ? 'Emitir de novo'
              : returns.length > 0
                ? 'Nova devolução'
                : 'Emitir nota de devolução'}
          </Button>
          <ReturnInvoiceDialog
            key={open ? 'open' : 'closed'}
            orderId={orderId}
            saleTitle={saleTitle}
            items={overview.items}
            open={open}
            onOpenChange={setOpen}
          />
        </>
      )}
    </div>
  )
}

/** Uma nota de devolução: situação, itens, valor e arquivos. */
function ReturnEntry({
  orderId,
  canCorrect,
  invoice,
  numbered,
  downloading,
  onDownload,
  onRecheck,
}: {
  orderId: string
  /** Pode pedir carta de correção (quem emite notas). */
  canCorrect: boolean
  invoice: ReturnInvoiceView
  /** Mais de uma devolução: mostra a ordem (1ª, 2ª...). */
  numbered: boolean
  downloading: DownloadTarget | null
  onDownload: (kind: 'xml' | 'danfe') => void
  /** "Consultar de novo" (só para quem pode emitir notas). */
  onRecheck?: () => Promise<unknown>
}) {
  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
        {numbered && <span>{invoice.sequence}ª devolução</span>}
        <Badge
          variant={
            invoice.status === 'rejected' || invoice.status === 'denied'
              ? 'destructive'
              : 'secondary'
          }
        >
          {INVOICE_STATUS_LABELS[invoice.status]}
        </Badge>
      </p>

      {invoice.status === 'processing' && (
        <p className="flex items-center gap-2 text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
          {invoiceTitle(invoice)}: enviando para autorização…
        </p>
      )}
      {invoice.status === 'processing' && invoice.stuck && (
        <StuckNotice what="A nota de devolução" onRecheck={onRecheck} />
      )}

      {invoice.status === 'rejected' && (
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
              O número foi consumido e o XML fica guardado. Os itens não contam como devolvidos:
              regularize o cadastro e emita outra nota de devolução.
            </p>
          </AlertDescription>
        </Alert>
      )}

      {invoice.status === 'authorized' && (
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

      {invoice.hasFiles && (
        <div className="flex flex-wrap gap-2">
          {invoiceFiles(invoice).map((kind) => (
            <Button
              key={kind}
              variant="outline"
              size="sm"
              disabled={downloading !== null}
              onClick={() => onDownload(kind)}
            >
              {downloading?.sequence === invoice.sequence && downloading.kind === kind ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <Download />
              )}
              {kind === 'danfe' ? 'DANFE da devolução' : 'XML da devolução'}
            </Button>
          ))}
        </div>
      )}

      {invoice.status === 'authorized' && (
        <InvoiceCorrectionSection
          orderId={orderId}
          invoice={invoice}
          canCorrect={canCorrect}
          returnSequence={invoice.sequence}
        />
      )}
    </div>
  )
}
