import { useQueryClient } from '@tanstack/react-query'
import { LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { MoneyInput } from '@/components/money-input'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { centsToInput, formatMoney, parseMoneyInput } from '@/lib/money'
import { ordersApi, type OrderDetail } from './orders-api'
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from './payment'
import { PaymentMethodSelect } from './payment-method-select'
import { orderKeys } from './use-orders'

/**
 * Registra que o dinheiro do pedido voltou ao cliente. A plataforma não
 * movimenta o dinheiro: o vendedor devolve por fora (Pix, estorno no
 * cartão...) e anota aqui como e quanto.
 */
export function RefundDialog({
  order,
  open,
  onOpenChange,
}: {
  order: OrderDetail
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [method, setMethod] = useState<PaymentMethod | null>(order.paymentMethod)
  const [amount, setAmount] = useState(centsToInput(order.total))
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const cents = parseMoneyInput(amount)
  const amountError =
    cents === undefined
      ? 'Valor inválido'
      : cents === null || cents < 1
        ? 'Informe o valor devolvido'
        : cents > order.total
          ? `No máximo ${formatMoney(order.total)} (o total do pedido)`
          : null
  const valid = !!method && !amountError

  async function submit() {
    if (!method || typeof cents !== 'number') return
    setSending(true)
    try {
      const updated = await ordersApi.registerRefund(order.id, {
        method,
        ...(cents !== order.total && { amount: cents }),
        ...(note.trim() && { note: note.trim() }),
        version: order.version,
      })
      queryClient.setQueryData(orderKeys.detail(order.id), updated)
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists() })
      toast.success(`Reembolso do pedido #${order.number} registrado`)
      onOpenChange(false)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        void queryClient.invalidateQueries({ queryKey: orderKeys.detail(order.id) })
      }
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível registrar o reembolso.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !sending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar reembolso</DialogTitle>
          <DialogDescription>
            Devolva o dinheiro ao cliente por fora (Pix, estorno no cartão, dinheiro) e registre
            aqui como foi.
            {order.paymentMethod && (
              <> O cliente pagou com {PAYMENT_METHOD_LABELS[order.paymentMethod].toLowerCase()}.</>
            )}
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="refund-method">Como foi devolvido</FieldLabel>
          <PaymentMethodSelect id="refund-method" value={method} onChange={setMethod} />
        </Field>
        <Field data-invalid={!!amountError || undefined}>
          <FieldLabel htmlFor="refund-amount">Valor devolvido</FieldLabel>
          <MoneyInput
            id="refund-amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={!!amountError || undefined}
          />
          {amountError ? (
            <FieldError>{amountError}</FieldError>
          ) : (
            <FieldDescription>Total do pedido: {formatMoney(order.total)}</FieldDescription>
          )}
        </Field>
        <Field>
          <FieldLabel htmlFor="refund-note">Observação (opcional)</FieldLabel>
          <Textarea
            id="refund-note"
            rows={2}
            maxLength={500}
            placeholder="Ex.: estorno pedido na maquininha"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
            Voltar
          </Button>
          <Button disabled={!valid || sending} onClick={() => void submit()}>
            {sending && <LoaderCircle className="animate-spin" />}
            Registrar reembolso
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
