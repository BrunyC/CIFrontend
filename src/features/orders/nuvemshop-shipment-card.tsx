import { useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, Truck } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { ApiError } from '@/lib/api'
import { logisticLabel } from '@/features/shipping/shipping'
import type { OrderDetail } from './orders-api'
import {
  nextShipmentSteps,
  nuvemshopShipmentApi,
  SHIPMENT_STATUS_LABELS,
  SHIPMENT_STEP_LABELS,
  type ShipmentStep,
  type ShipmentUpdateInput,
} from './nuvemshop-shipment'
import { orderKeys } from './use-orders'

/** O pedido volta da Nuvemshop pela fila de importação (lida a cada 2 s). */
const REFRESH_AFTER_MS = [1500, 4000]

/** Envio do pedido da Nuvemshop: etapa atual, rastreio e o próximo passo. */
export function NuvemshopShipmentCard({ order }: { order: OrderDetail }) {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState<ShipmentStep | null>(null)
  const [dispatching, setDispatching] = useState(false)
  const shipment = order.shipment
  if (order.channel !== 'nuvemshop' || !shipment || !order.ref) return null
  const ref = order.ref
  const steps = nextShipmentSteps(order)

  async function update(input: ShipmentUpdateInput) {
    setPending(input.step)
    try {
      await nuvemshopShipmentApi.update(ref.accountId, ref.externalId, input)
      toast.success(`Pedido #${order.number}: envio atualizado na Nuvemshop`)
      setDispatching(false)
      for (const ms of REFRESH_AFTER_MS) {
        setTimeout(() => {
          void queryClient.invalidateQueries({ queryKey: orderKeys.detail(order.id) })
          void queryClient.invalidateQueries({ queryKey: orderKeys.lists() })
        }, ms)
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível atualizar o envio.')
    } finally {
      setPending(null)
    }
  }

  function run(step: ShipmentStep) {
    if (step === 'dispatched') setDispatching(true)
    else void update({ step })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Truck className="size-4" />
          Envio
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-muted-foreground">Tipo</dt>
          <dd className="text-right">{logisticLabel(shipment, 'nuvemshop')}</dd>
          <dt className="text-muted-foreground">Etapa</dt>
          <dd className="text-right">
            {SHIPMENT_STATUS_LABELS[shipment.status ?? ''] ?? shipment.status ?? '—'}
          </dd>
          {shipment.trackingNumber && (
            <>
              <dt className="text-muted-foreground">Rastreio</dt>
              <dd className="truncate text-right font-mono">{shipment.trackingNumber}</dd>
            </>
          )}
        </dl>
        {steps.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {steps.map((step, i) => (
              <Button
                key={step}
                size="sm"
                variant={i === steps.length - 1 ? 'default' : 'outline'}
                disabled={!!pending}
                onClick={() => run(step)}
              >
                {pending === step && <LoaderCircle className="animate-spin" />}
                {SHIPMENT_STEP_LABELS[step]}
              </Button>
            ))}
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          A etiqueta sai pelo painel da Nuvemshop ou pelo app de frete da loja.
        </p>
      </CardContent>
      <DispatchDialog
        open={dispatching}
        pending={pending === 'dispatched'}
        onCancel={() => setDispatching(false)}
        onConfirm={(input) => void update({ step: 'dispatched', ...input })}
      />
    </Card>
  )
}

function DispatchDialog({
  open,
  pending,
  onCancel,
  onConfirm,
}: {
  open: boolean
  pending: boolean
  onCancel: () => void
  onConfirm: (input: Omit<ShipmentUpdateInput, 'step'>) => void
}) {
  const [code, setCode] = useState('')
  const [url, setUrl] = useState('')
  const [notify, setNotify] = useState(true)
  const urlInvalid = !!url.trim() && !/^https?:\/\/\S+$/i.test(url.trim())
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Despachar o pedido?</DialogTitle>
          <DialogDescription>
            O envio é marcado como despachado na Nuvemshop. Informe o rastreio para o comprador
            acompanhar.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="dispatch-code">Código de rastreio</FieldLabel>
          <Input
            id="dispatch-code"
            maxLength={100}
            placeholder="Ex.: AA123456789BR"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </Field>
        <Field data-invalid={urlInvalid || undefined}>
          <FieldLabel htmlFor="dispatch-url">Link de rastreio (opcional)</FieldLabel>
          <Input
            id="dispatch-url"
            type="url"
            maxLength={500}
            placeholder="https://"
            aria-invalid={urlInvalid || undefined}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          {urlInvalid && <FieldDescription>Use um link completo, com https://</FieldDescription>}
        </Field>
        <Field orientation="horizontal">
          <Checkbox
            id="dispatch-notify"
            checked={notify}
            onCheckedChange={(c) => setNotify(c === true)}
          />
          <FieldLabel htmlFor="dispatch-notify" className="font-normal">
            Avisar o comprador por e-mail
          </FieldLabel>
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={pending}>
            Voltar
          </Button>
          <Button
            disabled={pending || urlInvalid}
            onClick={() =>
              onConfirm({
                ...(code.trim() && { trackingCode: code.trim() }),
                ...(url.trim() && { trackingUrl: url.trim() }),
                notifyCustomer: notify,
              })
            }
          >
            {pending && <LoaderCircle className="animate-spin" />}
            Despachar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
