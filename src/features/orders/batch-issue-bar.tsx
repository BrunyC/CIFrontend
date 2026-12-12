import { useQueryClient } from '@tanstack/react-query'
import { CircleCheck, FileText, LoaderCircle, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { nfeApi, type BatchIssueResult } from '@/features/fiscal/nfe-api'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { MAX_BATCH_ISSUE } from './order-invoice'
import type { OrderSummary } from './orders-api'
import { orderKeys } from './use-orders'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * Barra acima da lista de pedidos: emite as notas dos pedidos selecionados
 * de uma vez e mostra o que não deu para emitir (com o motivo).
 */
export function BatchIssueBar({
  selected,
  onClear,
}: {
  selected: OrderSummary[]
  onClear: () => void
}) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [issuing, setIssuing] = useState(false)
  const [failed, setFailed] = useState<{ order: OrderSummary; error: string }[] | null>(null)
  const [sent, setSent] = useState(0)
  const count = selected.length

  async function issue() {
    setConfirming(false)
    setIssuing(true)
    try {
      // Na ordem dos pedidos: o mais antigo fica com o número de nota menor.
      const ids = [...selected].sort((a, b) => a.number - b.number).map((o) => o.id)
      const { results } = await nfeApi.issueMany(ids)
      const byId = new Map(selected.map((o) => [o.id, o]))
      const errors = results
        .filter((r): r is Extract<BatchIssueResult, { error: string }> => !!r.error)
        .map((r) => ({ order: byId.get(r.orderId), error: r.error }))
        .filter((r): r is { order: OrderSummary; error: string } => !!r.order)
      const ok = results.length - errors.length
      onClear()
      if (errors.length === 0) {
        toast.success(
          ok === 1
            ? 'Nota pedida: ela aparece como autorizada quando a SEFAZ responder.'
            : `${ok} notas pedidas: elas aparecem como autorizadas quando a SEFAZ responder.`,
        )
      } else {
        setSent(ok)
        setFailed(errors)
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível emitir as notas.')
    } finally {
      setIssuing(false)
      void queryClient.invalidateQueries({ queryKey: orderKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['nfe-pending'] })
      void queryClient.invalidateQueries({ queryKey: ['nfe-preview'] })
    }
  }

  return (
    <>
      <div
        className={cn(
          'flex flex-wrap items-center gap-2 rounded-lg border px-4 py-2.5 text-sm transition-colors',
          count > 0 ? 'border-info/40 bg-accent' : 'bg-muted/30',
        )}
      >
        <span className="text-muted-foreground">
          {count === 0
            ? `Selecione pedidos pagos sem nota para emitir as notas de uma vez (até ${MAX_BATCH_ISSUE})`
            : `${plural(count, 'pedido selecionado', 'pedidos selecionados')}`}
        </span>
        <div className="flex gap-2 sm:ml-auto">
          {count > 0 && (
            <Button variant="ghost" size="sm" onClick={onClear} disabled={issuing}>
              Limpar seleção
            </Button>
          )}
          <Button size="sm" disabled={count === 0 || issuing} onClick={() => setConfirming(true)}>
            {issuing ? <LoaderCircle className="animate-spin" /> : <FileText />}
            {issuing ? 'Emitindo…' : count > 1 ? `Emitir ${count} notas` : 'Emitir nota'}
          </Button>
        </div>
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {count === 1 ? 'Emitir a nota fiscal?' : `Emitir ${count} notas fiscais?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Cada nota vai para a SEFAZ e ganha um número; depois de autorizada, ela só pode ser
              cancelada, não desfeita. Pedido com pendência (cliente ou produto incompleto) fica de
              fora e aparece no resultado com o motivo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void issue()}>
              {count === 1 ? 'Emitir nota' : `Emitir ${count} notas`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={failed !== null} onOpenChange={(open) => !open && setFailed(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {failed && plural(failed.length, 'pedido ficou', 'pedidos ficaram')} sem nota
            </DialogTitle>
            <DialogDescription>
              {sent > 0 && (
                <span className="mb-1 flex items-center gap-1.5 text-foreground">
                  <CircleCheck className="size-4 text-success" aria-hidden />
                  {plural(sent, 'nota pedida', 'notas pedidas')}: aparecem como autorizadas quando a
                  SEFAZ responder.
                </span>
              )}
              Corrija o que falta em cada pedido e emita de novo.
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-80 divide-y overflow-y-auto text-sm">
            {failed?.map(({ order, error }) => (
              <li key={order.id} className="flex gap-2 py-2">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                <div className="min-w-0">
                  <Link
                    to={`/pedidos/${order.id}`}
                    className="font-medium hover:underline"
                    onClick={() => setFailed(null)}
                  >
                    Pedido #{order.number}
                  </Link>
                  <span className="text-muted-foreground"> · {order.customerName}</span>
                  <p className="text-muted-foreground">{error}</p>
                </div>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button onClick={() => setFailed(null)}>Entendi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
