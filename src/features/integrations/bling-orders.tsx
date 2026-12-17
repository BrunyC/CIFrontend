import { useQueryClient } from '@tanstack/react-query'
import { CircleCheck, LoaderCircle, Receipt, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useCan } from '@/features/auth/permissions'
import { ApiError } from '@/lib/api'
import { integrationsApi, type BlingOrderSync } from './integrations-api'
import { integrationKeys, useBlingOrderSync } from './use-integrations'

const TIME = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** Envio dos pedidos da plataforma ao Bling (linha da conta conectada). */
export function BlingOrders({ companyId }: { companyId: string }) {
  const sync = useBlingOrderSync(companyId)
  const canManage = useCan('integrations.manage')
  const queryClient = useQueryClient()
  const [saving, setSaving] = useState(false)

  async function toggle(enabled: boolean) {
    setSaving(true)
    try {
      const data = await integrationsApi.setBlingOrderSync(companyId, enabled)
      queryClient.setQueryData(integrationKeys.blingOrderSync(companyId), data)
      toast.success(
        enabled ? 'Pedidos novos vão para o Bling' : 'Pedidos novos não vão mais para o Bling',
      )
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  if (sync.isPending) return null
  if (sync.isError) {
    return (
      <p className="basis-full pl-8 text-xs text-destructive">
        Não foi possível carregar o envio de pedidos.
      </p>
    )
  }

  const data = sync.data
  return (
    <div className="basis-full space-y-2 pl-8 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          {data.enabled ? (
            <p className="flex items-center gap-1.5 text-muted-foreground">
              <StatusIcon data={data} />
              <span>{ordersText(data)}</span>
            </p>
          ) : (
            <p className="flex items-center gap-1.5 text-muted-foreground">
              <Receipt className="size-4 shrink-0" aria-hidden />
              <span>
                Os pedidos não vão ao Bling. Ao ligar, cada pedido criado a partir de agora vai como
                pedido de venda quando o pagamento for confirmado, com os dados do cliente.
              </span>
            </p>
          )}
        </div>
        {canManage && (
          <Button
            variant="outline"
            size="sm"
            disabled={saving}
            onClick={() => void toggle(!data.enabled)}
          >
            {saving ? <LoaderCircle className="animate-spin" /> : <Receipt />}
            {data.enabled ? 'Parar envio de pedidos' : 'Enviar pedidos ao Bling'}
          </Button>
        )}
      </div>
      {data.problems.length > 0 && (
        <details className="rounded-md border px-3 py-2 text-xs">
          <summary className="cursor-pointer text-warning-foreground">
            {data.problems.length === 1
              ? 'Ver 1 pedido com pendência'
              : `Ver os ${data.problems.length} pedidos com pendência`}
          </summary>
          <ul className="mt-2 space-y-1">
            {data.problems.map((p) => (
              <li key={p.orderId}>
                <span className="font-medium">Pedido #{p.orderNumber}</span>
                <span className="text-muted-foreground">
                  {' — '}
                  {p.status === 'retrying' ? `tentando de novo: ${p.message}` : p.message}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

function StatusIcon({ data }: { data: BlingOrderSync }) {
  if (data.counts.pending > 0) {
    return <LoaderCircle className="size-4 shrink-0 animate-spin text-info" aria-hidden />
  }
  if (data.counts.error > 0) {
    return <TriangleAlert className="size-4 shrink-0 text-warning-foreground" aria-hidden />
  }
  return <CircleCheck className="size-4 shrink-0 text-success" aria-hidden />
}

/** "Pedidos vão ao Bling desde 17/12/2026 20:00. 3 no Bling · 1 aguardando pagamento." */
function ordersText(data: BlingOrderSync): string {
  const since = data.startedAt ? ` desde ${TIME.format(new Date(data.startedAt))}` : ''
  const { pending, waiting, synced, error } = data.counts
  const parts: string[] = []
  if (pending > 0) parts.push(`enviando ${pending}`)
  parts.push(`${synced} no Bling`)
  if (waiting > 0) parts.push(`${waiting} aguardando pagamento`)
  if (error > 0) parts.push(`${error} com erro`)
  return `Pedidos vão ao Bling${since}. ${parts.join(' · ')}.`
}
