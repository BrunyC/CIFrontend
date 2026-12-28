import { useQueryClient } from '@tanstack/react-query'
import { LoaderCircle } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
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
import { orderKeys } from '@/features/orders/use-orders'
import { dateTime } from '@/lib/dates'
import { invoiceTitle, normalizeReason } from './invoice'
import { CANCEL_REASON_MAX, CANCEL_REASON_MIN, nfeApi, type InvoiceView } from './nfe-api'
import { invoiceKey } from './use-invoice'

/**
 * Pede o cancelamento da NF-e autorizada, com o motivo exigido pela SEFAZ.
 * O resultado chega depois (a nota fica "cancelando" até lá). Sem
 * `onSubmit`, cancela a nota do pedido `orderId`.
 */
export function CancelInvoiceDialog({
  orderId,
  invoice,
  open,
  onOpenChange,
  defaultReason = '',
  onSubmit,
  notice,
  placeholder = 'Ex.: venda cancelada a pedido do comprador',
}: {
  orderId: string
  invoice: Pick<InvoiceView, 'series' | 'number' | 'cancelDeadline'>
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultReason?: string
  /** Outra nota (ex.: devolução de compra): pede o cancelamento por aqui. */
  onSubmit?: (reason: string) => Promise<void>
  /** Aviso a mais abaixo do título. */
  notice?: ReactNode
  placeholder?: string
}) {
  const queryClient = useQueryClient()
  const [reason, setReason] = useState(defaultReason)
  const [sending, setSending] = useState(false)
  const length = normalizeReason(reason).length
  const valid = length >= CANCEL_REASON_MIN && length <= CANCEL_REASON_MAX

  async function submit() {
    setSending(true)
    try {
      if (onSubmit) {
        await onSubmit(normalizeReason(reason))
      } else {
        const res = await nfeApi.cancel(orderId, normalizeReason(reason))
        queryClient.setQueryData(invoiceKey(orderId), res)
        void queryClient.invalidateQueries({ queryKey: ['nfe-pending'] })
        void queryClient.invalidateQueries({ queryKey: orderKeys.lists() })
      }
      onOpenChange(false)
    } catch (err) {
      // 409 (prazo, pedido enviado, já cancelada): mostra o estado atual.
      if (!onSubmit) void queryClient.invalidateQueries({ queryKey: invoiceKey(orderId) })
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível cancelar a nota.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !sending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancelar a {invoiceTitle(invoice)}?</DialogTitle>
          <DialogDescription>
            O cancelamento vai para a SEFAZ e não pode ser desfeito.
            {invoice.cancelDeadline && (
              <> Prazo: até {dateTime.format(new Date(invoice.cancelDeadline))}.</>
            )}
          </DialogDescription>
        </DialogHeader>
        {notice}
        <Field>
          <FieldLabel htmlFor="cancel-reason">Motivo</FieldLabel>
          <Textarea
            id="cancel-reason"
            rows={3}
            maxLength={CANCEL_REASON_MAX}
            placeholder={placeholder}
            value={reason}
            aria-invalid={length > 0 && !valid}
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
          <Button variant="destructive" disabled={!valid || sending} onClick={() => void submit()}>
            {sending && <LoaderCircle className="animate-spin" />}
            Cancelar nota
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
