import { Clock, LoaderCircle, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'

/**
 * Pedido à SEFAZ sem resposta há mais tempo que o normal. O sistema consulta
 * de novo sozinho; quem pode emitir notas também consulta na hora.
 */
export function StuckNotice({
  what,
  onRecheck,
}: {
  /** "A emissão", "O cancelamento"... */
  what: string
  /** Sem a permissão de emitir notas: só o aviso. */
  onRecheck?: () => Promise<unknown>
}) {
  const [sending, setSending] = useState(false)

  async function recheck() {
    if (!onRecheck) return
    setSending(true)
    try {
      await onRecheck()
      toast.success('Consultando de novo: a resposta aparece aqui em instantes.')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível consultar de novo.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
      <Clock className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        {what} está demorando mais que o normal. O sistema consulta de novo sozinho
        {onRecheck ? '; se preferir, consulte agora.' : '.'}
      </span>
      {onRecheck && (
        <Button size="sm" variant="outline" disabled={sending} onClick={() => void recheck()}>
          {sending ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
          Consultar de novo
        </Button>
      )}
    </div>
  )
}
