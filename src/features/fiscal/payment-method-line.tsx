import { useQueryClient } from '@tanstack/react-query'
import { CircleAlert, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { ApiError } from '@/lib/api'
import { ordersApi, type OrderDetail } from '@/features/orders/orders-api'
import { type PaymentMethod } from '@/features/orders/payment'
import { PaymentMethodSelect } from '@/features/orders/payment-method-select'
import { orderKeys } from '@/features/orders/use-orders'
import { paymentMethodText } from './payment-method-text'

/**
 * Forma de pagamento que vai na nota, com a troca antes de emitir (venda "a
 * combinar" ou forma personalizada do canal, que chega como "outra forma").
 */
export function PaymentMethodLine({
  order,
  canChange,
}: {
  order: OrderDetail
  canChange: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
      <span>
        Forma de pagamento na nota:{' '}
        <span className="font-medium text-foreground">
          {paymentMethodText(order.paymentMethod)}
        </span>
      </span>
      {canChange && (
        <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setOpen(true)}>
          Trocar
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Forma de pagamento</DialogTitle>
            <DialogDescription>
              Informe como o cliente pagou. Ela vai na nota e não muda mais com o canal.
            </DialogDescription>
          </DialogHeader>
          {open && <PaymentMethodForm order={order} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function PaymentMethodForm({ order, onDone }: { order: OrderDetail; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [method, setMethod] = useState<PaymentMethod | null>(order.paymentMethod)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!method) return
    setSaving(true)
    setError(null)
    try {
      const updated = await ordersApi.updatePaymentMethod(order.id, {
        paymentMethod: method,
        version: order.version,
      })
      queryClient.setQueryData(orderKeys.detail(order.id), updated)
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists() })
      toast.success('Forma de pagamento atualizada')
      onDone()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar.')
      if (err instanceof ApiError && err.status === 409) {
        void queryClient.invalidateQueries({ queryKey: orderKeys.detail(order.id) })
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="space-y-6" noValidate>
      {error && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <Field>
        <FieldLabel htmlFor="nfe-payment-method">Forma de pagamento</FieldLabel>
        <PaymentMethodSelect id="nfe-payment-method" value={method} onChange={setMethod} />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving || !method || method === order.paymentMethod}>
          {saving && <LoaderCircle className="animate-spin" />}
          Salvar
        </Button>
      </DialogFooter>
    </form>
  )
}
