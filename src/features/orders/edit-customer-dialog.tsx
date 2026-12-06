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
import { ApiError } from '@/lib/api'
import { ordersApi, type OrderDetail } from './orders-api'
import {
  buildRecipient,
  toRecipientDraft,
  type RecipientDraft,
  type RecipientErrors,
} from './recipient'
import { RecipientFields } from './recipient-fields'
import { orderKeys } from './use-orders'

interface Props {
  order: OrderDetail
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Corrige cliente e endereços do pedido. */
export function EditCustomerDialog({ order, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Cliente e endereço</DialogTitle>
          <DialogDescription>
            Corrija os dados do pedido #{order.number}. A nota fiscal usa estes dados.
          </DialogDescription>
        </DialogHeader>
        {/* Remonta a cada abertura: começa sempre com os dados atuais. */}
        {open && <EditCustomerForm order={order} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function EditCustomerForm({ order, onDone }: { order: OrderDetail; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<RecipientDraft>(() => toRecipientDraft(order))
  const [submitted, setSubmitted] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const errors: RecipientErrors = {}
  const input = buildRecipient(draft, errors)
  const shownErrors = submitted ? errors : {}

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    setServerError(null)
    if (Object.keys(errors).length > 0) return
    setSaving(true)
    try {
      const updated = await ordersApi.updateCustomer(order.id, { ...input, version: order.version })
      queryClient.setQueryData(orderKeys.detail(order.id), updated)
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists() })
      toast.success('Dados do cliente atualizados')
      onDone()
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Não foi possível salvar.')
      if (err instanceof ApiError && err.status === 409) {
        void queryClient.invalidateQueries({ queryKey: orderKeys.detail(order.id) })
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="space-y-6" noValidate>
      {serverError && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}
      <RecipientFields value={draft} onChange={setDraft} errors={shownErrors} idPrefix="edit" />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <LoaderCircle className="animate-spin" />}
          Salvar
        </Button>
      </DialogFooter>
    </form>
  )
}
