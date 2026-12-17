import { LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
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
import type { ShipmentUpdateInput } from './nuvemshop-shipment'

/**
 * Despacho de pedidos da Nuvemshop. Um pedido: pede o rastreio. Vários: só
 * confirma (o rastreio é de cada pacote; informe pelo pedido).
 */
export function DispatchDialog({
  open,
  count = 1,
  pending,
  onCancel,
  onConfirm,
}: {
  open: boolean
  /** Quantos pedidos serão despachados. */
  count?: number
  pending: boolean
  onCancel: () => void
  onConfirm: (input: Omit<ShipmentUpdateInput, 'step'>) => void
}) {
  const [code, setCode] = useState('')
  const [url, setUrl] = useState('')
  const [notify, setNotify] = useState(true)
  const single = count === 1
  const urlInvalid = single && !!url.trim() && !/^https?:\/\/\S+$/i.test(url.trim())
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {single ? 'Despachar o pedido?' : `Despachar ${count} pedidos?`}
          </DialogTitle>
          <DialogDescription>
            {single
              ? 'O envio é marcado como despachado na Nuvemshop. Informe o rastreio para o comprador acompanhar.'
              : 'Os envios são marcados como despachados na Nuvemshop, sem código de rastreio. Para informar o rastreio, despache cada pedido pela linha ou pelo pedido.'}
          </DialogDescription>
        </DialogHeader>
        {single && (
          <>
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
              {urlInvalid && (
                <FieldDescription>Use um link completo, com https://</FieldDescription>
              )}
            </Field>
          </>
        )}
        <Field orientation="horizontal">
          <Checkbox
            id="dispatch-notify"
            checked={notify}
            onCheckedChange={(c) => setNotify(c === true)}
          />
          <FieldLabel htmlFor="dispatch-notify" className="font-normal">
            {single ? 'Avisar o comprador por e-mail' : 'Avisar os compradores por e-mail'}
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
                ...(single && code.trim() && { trackingCode: code.trim() }),
                ...(single && url.trim() && { trackingUrl: url.trim() }),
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
