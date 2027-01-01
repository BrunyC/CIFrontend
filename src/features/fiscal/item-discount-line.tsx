import { useQueryClient } from '@tanstack/react-query'
import { CircleAlert, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { MoneyInput } from '@/components/money-input'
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
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { ApiError } from '@/lib/api'
import { centsToInput, formatMoney } from '@/lib/money'
import { ordersApi, type OrderDetail } from '@/features/orders/orders-api'
import { orderKeys } from '@/features/orders/use-orders'
import { buildItemDiscounts, hasItemDiscounts } from './item-discounts'

/**
 * Como o desconto do pedido vai na nota: dividido entre os produtos ou
 * indicado pelo vendedor (num produto só, por exemplo).
 */
export function ItemDiscountLine({ order, canChange }: { order: OrderDetail; canChange: boolean }) {
  const [open, setOpen] = useState(false)
  if (order.discount <= 0) return null
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
      <span>
        Desconto de {formatMoney(order.discount)} na nota:{' '}
        <span className="font-medium text-foreground">
          {hasItemDiscounts(order) ? 'indicado por produto' : 'dividido entre os produtos'}
        </span>
      </span>
      {canChange && (
        <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setOpen(true)}>
          Indicar por produto
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Desconto por produto</DialogTitle>
            <DialogDescription>
              Informe em quais produtos fica o desconto de {formatMoney(order.discount)}. O que
              sobrar continua dividido entre os produtos. O total do pedido não muda.
            </DialogDescription>
          </DialogHeader>
          {open && <ItemDiscountForm order={order} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ItemDiscountForm({ order, onDone }: { order: OrderDetail; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [drafts, setDrafts] = useState(() =>
    order.items.map((i) => (i.discount ? centsToInput(i.discount) : '')),
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const result = buildItemDiscounts(order, drafts)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!result.ok) return
    setSaving(true)
    setError(null)
    try {
      const updated = await ordersApi.updateItemDiscounts(order.id, {
        discounts: result.discounts,
        version: order.version,
      })
      queryClient.setQueryData(orderKeys.detail(order.id), updated)
      toast.success('Desconto por produto atualizado')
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
      <div className="space-y-4">
        {order.items.map((item, k) => {
          const id = `item-discount-${k}`
          const itemError = !result.ok ? result.errors[k] : undefined
          return (
            <Field key={id} data-invalid={!!itemError}>
              <FieldLabel htmlFor={id} className="flex flex-wrap justify-between gap-x-2">
                <span>
                  {item.productName}
                  {item.label && ` - ${item.label}`}
                </span>
                <span className="font-normal text-muted-foreground">
                  {item.quantity} × {formatMoney(item.unitPrice)} = {formatMoney(item.total)}
                </span>
              </FieldLabel>
              <MoneyInput
                id={id}
                value={drafts[k]}
                aria-invalid={!!itemError}
                onChange={(e) => setDrafts((d) => d.map((v, i) => (i === k ? e.target.value : v)))}
              />
              <FieldError>{itemError}</FieldError>
            </Field>
          )
        })}
      </div>
      <p className="text-sm text-muted-foreground" role="status">
        {result.ok
          ? result.rest > 0
            ? `Indicado: ${formatMoney(result.indicated)}. ${formatMoney(result.rest)} continua dividido entre os produtos.`
            : `Todo o desconto indicado (${formatMoney(result.indicated)}).`
          : (result.message ?? 'Confira os valores marcados.')}
      </p>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving || !result.ok}>
          {saving && <LoaderCircle className="animate-spin" />}
          Salvar
        </Button>
      </DialogFooter>
    </form>
  )
}
