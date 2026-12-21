import { useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Input } from '@/components/ui/input'
import { ApiError } from '@/lib/api'
import { formatMoney } from '@/lib/money'
import { nfeApi, type ReturnableItem } from './nfe-api'
import {
  availableItems,
  fullSelection,
  isFullReturn,
  missingCfop,
  selectedItems,
  selectionValue,
  type ReturnSelection,
} from './return-invoice'
import { returnKey } from './use-invoice'

/**
 * Escolhe o que voltou e pede a nota de devolução (entrada que desfaz a
 * venda). Começa com tudo o que ainda não voltou; devolução parcial ajusta as
 * quantidades e o resto pode voltar depois em outra nota.
 */
export function ReturnInvoiceDialog({
  orderId,
  saleTitle,
  items: saleItems,
  open,
  onOpenChange,
}: {
  orderId: string
  /** "NF-e nº 12, série 1" (a nota de venda). */
  saleTitle: string
  /** Itens da nota de venda (os que já voltaram inteiros ficam de fora). */
  items: ReturnableItem[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const items = availableItems(saleItems)
  const [selection, setSelection] = useState<ReturnSelection>(() => fullSelection(items))
  const [sending, setSending] = useState(false)
  const chosen = selectedItems(items, selection)
  const noCfop = missingCfop(items, selection)
  const valid = chosen.length > 0 && noCfop.length === 0

  function setQuantity(item: ReturnableItem, raw: string) {
    const n = Math.trunc(Number(raw))
    const quantity = Number.isFinite(n) ? Math.min(Math.max(n, 0), item.quantity) : 0
    setSelection((s) => ({ ...s, [item.position]: quantity }))
  }

  async function submit() {
    setSending(true)
    try {
      await nfeApi.issueReturn(orderId, isFullReturn(items, selection) ? undefined : chosen)
      await queryClient.invalidateQueries({ queryKey: returnKey(orderId) })
      void queryClient.invalidateQueries({ queryKey: ['nfe-pending'] })
      onOpenChange(false)
    } catch (err) {
      void queryClient.invalidateQueries({ queryKey: returnKey(orderId) })
      toast.error(
        err instanceof ApiError ? err.message : 'Não foi possível emitir a nota de devolução.',
      )
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !sending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Emitir nota de devolução</DialogTitle>
          <DialogDescription>
            Nota de entrada que desfaz a venda da {saleTitle}, com os mesmos valores (CFOP de
            devolução e CSOSN 900). Vai para a SEFAZ e não pode ser desfeita. Marque o que voltou.
          </DialogDescription>
        </DialogHeader>
        <ul className="divide-y rounded-md border text-sm">
          {items.map((item) => {
            const quantity = selection[item.position] ?? 0
            const id = `return-item-${item.position}`
            return (
              <li key={item.position} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <Checkbox
                  id={id}
                  checked={quantity > 0}
                  onCheckedChange={(checked) =>
                    setSelection((s) => ({
                      ...s,
                      [item.position]: checked ? item.quantity : 0,
                    }))
                  }
                />
                <label htmlFor={id} className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{item.description}</span>
                  <span className="block truncate font-mono text-xs text-muted-foreground">
                    {item.sku} · CFOP {item.saleCfop} → {item.returnCfop ?? '?'}
                  </span>
                </label>
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Input
                    type="number"
                    min={0}
                    max={item.quantity}
                    step={1}
                    value={quantity}
                    aria-label={`Quantidade devolvida de ${item.description}`}
                    className="h-8 w-16 text-right tabular-nums"
                    onChange={(e) => setQuantity(item, e.target.value)}
                  />
                  de {item.quantity} {item.unit}
                  {item.returned > 0 && (
                    <span className="text-xs">({item.returned} já voltaram)</span>
                  )}
                </span>
                <span className="w-24 text-right whitespace-nowrap tabular-nums">
                  {formatMoney(item.unitPrice * quantity)}
                </span>
              </li>
            )
          })}
        </ul>
        {noCfop.length > 0 && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>
              Sem CFOP de devolução para:{' '}
              {noCfop.map((i) => `${i.description} (CFOP ${i.saleCfop})`).join(', ')}. Confira com o
              contador.
            </AlertDescription>
          </Alert>
        )}
        <p className="text-sm text-muted-foreground">
          Produtos que voltam:{' '}
          <span className="font-medium text-foreground tabular-nums">
            {formatMoney(selectionValue(items, selection))}
          </span>
          . Frete e desconto da venda entram na mesma proporção.
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
            Voltar
          </Button>
          <Button disabled={!valid || sending} onClick={() => void submit()}>
            {sending && <LoaderCircle className="animate-spin" />}
            Emitir nota de devolução
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
