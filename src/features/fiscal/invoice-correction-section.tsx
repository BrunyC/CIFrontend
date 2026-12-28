import { useQueryClient } from '@tanstack/react-query'
import { Download, FilePen, InfoIcon, LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { downloadBase64 } from '@/features/shipping/shipping'
import { dateTime } from '@/lib/dates'
import { invoiceTitle, normalizeReason } from './invoice'
import { correctionFinishedNow, correctionState, currentCorrection } from './invoice-correction'
import {
  CORRECTION_TEXT_MAX,
  CORRECTION_TEXT_MIN,
  MAX_CORRECTIONS,
  nfeApi,
  type InvoiceCorrection,
  type InvoiceFile,
  type InvoiceView,
} from './nfe-api'
import { StuckNotice } from './stuck-notice'
import { invoiceKey, returnKey, useOrderRecheck } from './use-invoice'

const STATUS: Record<InvoiceCorrection['status'], string> = {
  processing: 'Enviando…',
  registered: 'Registrada',
  refused: 'Recusada',
}

/**
 * Nota sem pedido (ex.: devolução de compra): como pedir a carta, baixar os
 * arquivos e consultar de novo a demorada.
 */
export interface CorrectionActions {
  correct: (text: string) => Promise<void>
  file: (sequence: number, format: 'xml' | 'pdf') => Promise<InvoiceFile>
  recheck?: () => Promise<unknown>
}

/**
 * Carta de correção (CC-e) da nota autorizada: botão, histórico das cartas e
 * aviso quando a SEFAZ responde. Vale a última carta registrada.
 */
export function InvoiceCorrectionSection({
  orderId,
  invoice,
  canCorrect,
  returnSequence,
  actions,
  hint = 'Corrige erro da nota que não mexe em valores, impostos, quantidades, cliente nem datas (ex.: endereço, descrição do produto, transportadora).',
}: {
  orderId: string
  invoice: InvoiceView
  canCorrect: boolean
  /** Carta de uma nota de devolução (ordem no pedido); sem ela, a da venda. */
  returnSequence?: number
  /** Nota sem pedido: as ações vêm daqui. */
  actions?: CorrectionActions
  /** Texto antes da primeira carta. */
  hint?: string
}) {
  const [open, setOpen] = useState(false)
  const state = correctionState(invoice)
  const corrections = invoice.corrections ?? []

  // Avisa quando a carta que estava indo para a SEFAZ termina.
  const last = useRef(invoice)
  useEffect(() => {
    const done = correctionFinishedNow(last.current, invoice)
    last.current = invoice
    if (!done) return
    if (done.status === 'registered') toast.success(`Carta de correção ${done.sequence} registrada`)
    else toast.error(`Carta de correção recusada: ${done.refusal?.message ?? 'veja o motivo'}`)
  }, [invoice])

  if (state.kind === 'none' && corrections.length === 0) return null

  return (
    <div className="space-y-2 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">Carta de correção</p>
        {canCorrect && state.kind === 'available' && (
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
            <FilePen />
            {corrections.some((c) => c.status === 'registered')
              ? 'Nova carta de correção'
              : 'Emitir carta de correção'}
          </Button>
        )}
      </div>
      {corrections.length === 0 ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : (
        <ul className="divide-y">
          {corrections.map((c) => (
            <CorrectionRow
              key={`${c.sequence}-${c.requestedAt}`}
              orderId={orderId}
              item={c}
              canRecheck={canCorrect}
              returnSequence={returnSequence}
              actions={actions}
            />
          ))}
        </ul>
      )}
      {state.kind === 'limit' && (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />A nota já tem{' '}
          {MAX_CORRECTIONS} cartas de correção, o limite da SEFAZ.
        </p>
      )}
      {/* Montado ao abrir: o texto começa sempre com o da última carta registrada. */}
      {state.kind === 'available' && open && (
        <CorrectionDialog
          orderId={orderId}
          invoice={invoice}
          returnSequence={returnSequence}
          actions={actions}
          sequence={state.sequence}
          open={open}
          onOpenChange={setOpen}
        />
      )}
    </div>
  )
}

function CorrectionRow({
  orderId,
  item,
  canRecheck,
  returnSequence,
  actions,
}: {
  orderId: string
  item: InvoiceCorrection
  canRecheck: boolean
  returnSequence?: number
  actions?: CorrectionActions
}) {
  const orderRecheck = useOrderRecheck(orderId)
  const recheck = actions ? actions.recheck : orderRecheck
  const [downloading, setDownloading] = useState<'xml' | 'pdf' | null>(null)

  async function download(format: 'xml' | 'pdf') {
    setDownloading(format)
    try {
      const file = actions
        ? await actions.file(item.sequence, format)
        : await nfeApi.correctionFile(orderId, item.sequence, format, returnSequence)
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

  return (
    <li className="space-y-1 py-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">Carta nº {item.sequence}</span>
        <Badge
          variant={
            item.status === 'refused'
              ? 'destructive'
              : item.status === 'registered'
                ? 'secondary'
                : 'outline'
          }
        >
          {item.status === 'processing' && <LoaderCircle className="animate-spin" />}
          {STATUS[item.status]}
        </Badge>
        <span className="text-muted-foreground">
          {dateTime.format(new Date(item.registeredAt ?? item.requestedAt))}
          {item.protocol && <> · protocolo {item.protocol}</>}
        </span>
        {item.hasXml && (
          <span className="ml-auto flex gap-2">
            {item.hasPdf && (
              <Button
                variant="outline"
                size="sm"
                disabled={downloading !== null}
                onClick={() => void download('pdf')}
              >
                {downloading === 'pdf' ? <LoaderCircle className="animate-spin" /> : <Download />}
                PDF
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={downloading !== null}
              onClick={() => void download('xml')}
            >
              {downloading === 'xml' ? <LoaderCircle className="animate-spin" /> : <Download />}
              XML
            </Button>
          </span>
        )}
      </div>
      <p className="whitespace-pre-line text-muted-foreground">{item.text}</p>
      {item.status === 'processing' && item.stuck && (
        <StuckNotice
          what="A carta de correção"
          onRecheck={canRecheck && recheck ? recheck : undefined}
        />
      )}
      {item.refusal && (
        <p className="text-destructive">
          Recusada (código {item.refusal.code}): {item.refusal.message}
        </p>
      )}
    </li>
  )
}

/**
 * Pede a carta de correção. A carta nova substitui as anteriores: o texto
 * começa com o da última registrada para o vendedor completar.
 */
function CorrectionDialog({
  orderId,
  invoice,
  returnSequence,
  actions,
  sequence,
  open,
  onOpenChange,
}: {
  orderId: string
  invoice: InvoiceView
  returnSequence?: number
  actions?: CorrectionActions
  sequence: number
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const previous = currentCorrection(invoice)
  const [text, setText] = useState(previous?.text ?? '')
  const [sending, setSending] = useState(false)
  const length = normalizeReason(text).length
  const valid = length >= CORRECTION_TEXT_MIN && length <= CORRECTION_TEXT_MAX

  async function submit() {
    setSending(true)
    try {
      if (actions) {
        await actions.correct(normalizeReason(text))
      } else if (returnSequence === undefined) {
        const res = await nfeApi.correct(orderId, normalizeReason(text))
        queryClient.setQueryData(invoiceKey(orderId), res)
      } else {
        await nfeApi.correctReturn(orderId, returnSequence, normalizeReason(text))
        void queryClient.invalidateQueries({ queryKey: returnKey(orderId) })
      }
      onOpenChange(false)
    } catch (err) {
      if (!actions) {
        void queryClient.invalidateQueries({
          queryKey: returnSequence === undefined ? invoiceKey(orderId) : returnKey(orderId),
        })
      }
      toast.error(
        err instanceof ApiError ? err.message : 'Não foi possível enviar a carta de correção.',
      )
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !sending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Carta de correção da {invoiceTitle(invoice)}</DialogTitle>
          <DialogDescription>
            A carta vai para a SEFAZ e fica ligada à nota. Não pode corrigir valores, impostos,
            quantidades, preço, o cliente ou o emitente, nem as datas de emissão e saída: para isso,
            cancele a nota ou emita a nota de devolução.
          </DialogDescription>
        </DialogHeader>
        {previous && (
          <p className="flex items-start gap-2 rounded-md bg-muted p-2 text-xs text-muted-foreground">
            <InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Esta será a carta nº {sequence} e substitui a nº {previous.sequence}. O texto abaixo é o
            da carta anterior: mantenha o que continua valendo e acrescente a nova correção.
          </p>
        )}
        <Field>
          <FieldLabel htmlFor="correction-text">O que corrigir</FieldLabel>
          <Textarea
            id="correction-text"
            rows={5}
            maxLength={CORRECTION_TEXT_MAX}
            placeholder="Ex.: Onde se lê 'Rua das Flores, 10', leia-se 'Rua das Flores, 100, apto 12'."
            value={text}
            aria-invalid={length > 0 && !valid}
            onChange={(e) => setText(e.target.value)}
          />
          <FieldDescription className="flex justify-between gap-2">
            <span>
              De {CORRECTION_TEXT_MIN} a {CORRECTION_TEXT_MAX} caracteres (exigência da SEFAZ).
            </span>
            <span className="tabular-nums">
              {length}/{CORRECTION_TEXT_MAX}
            </span>
          </FieldDescription>
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
            Voltar
          </Button>
          <Button disabled={!valid || sending} onClick={() => void submit()}>
            {sending && <LoaderCircle className="animate-spin" />}
            Enviar carta de correção
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
