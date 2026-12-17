import { useQueryClient } from '@tanstack/react-query'
import { CircleCheck, LoaderCircle, TriangleAlert, Upload } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useCan } from '@/features/auth/permissions'
import { ApiError } from '@/lib/api'
import { integrationsApi, type BlingProductSync } from './integrations-api'
import { BlingStock } from './bling-stock'
import { integrationKeys, useBlingProductSync } from './use-integrations'

const TIME = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** Envio dos produtos da plataforma para a conta do Bling (linha da conta conectada). */
export function BlingProducts({ companyId }: { companyId: string }) {
  const sync = useBlingProductSync(companyId)
  const canManage = useCan('integrations.manage')
  const queryClient = useQueryClient()
  const [starting, setStarting] = useState(false)

  async function start() {
    setStarting(true)
    try {
      const { queued } = await integrationsApi.startBlingProductSync(companyId)
      await queryClient.invalidateQueries({
        queryKey: integrationKeys.blingProductSync(companyId),
      })
      toast.success(
        `${queued} ${queued === 1 ? 'produto na fila' : 'produtos na fila'} para o Bling`,
        { description: 'O envio acontece em segundo plano; acompanhe pela barra.' },
      )
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível enviar os produtos.')
    } finally {
      setStarting(false)
    }
  }

  if (sync.isPending) return null
  if (sync.isError) {
    return (
      <p className="basis-full pl-8 text-xs text-destructive">
        Não foi possível carregar o envio de produtos.
      </p>
    )
  }

  const data = sync.data
  const running = data.counts.pending > 0
  return (
    <div className="basis-full space-y-2 pl-8 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          {!data.enabled ? (
            <p className="text-muted-foreground">
              Os produtos ainda não foram enviados. Produtos com o mesmo SKU que já existem no Bling
              são vinculados, sem duplicar.
            </p>
          ) : running ? (
            <SyncProgress data={data} />
          ) : (
            <p className="flex items-center gap-1.5 text-muted-foreground">
              {data.counts.error > 0 ? (
                <TriangleAlert className="size-4 shrink-0 text-warning-foreground" aria-hidden />
              ) : (
                <CircleCheck className="size-4 shrink-0 text-success" aria-hidden />
              )}
              <span>
                Envio concluído
                {data.run
                  ? ` (iniciado em ${TIME.format(new Date(data.run.startedAt))})`
                  : ''}. {countsText(data)} Alterações nos produtos vão sozinhas.
              </span>
            </p>
          )}
        </div>
        {canManage && (
          <Button
            variant="outline"
            size="sm"
            disabled={starting || running}
            onClick={() => void start()}
            title={
              running
                ? 'Aguarde o envio em andamento terminar'
                : data.enabled
                  ? 'Manda de novo todos os produtos, inclusive os que deram erro'
                  : 'Manda todos os produtos e liga o envio automático das alterações'
            }
          >
            {starting ? <LoaderCircle className="animate-spin" /> : <Upload />}
            {data.enabled ? 'Enviar todos de novo' : 'Enviar produtos ao Bling'}
          </Button>
        )}
      </div>
      {data.problems.length > 0 && (
        <details className="rounded-md border px-3 py-2 text-xs">
          <summary className="cursor-pointer text-warning-foreground">
            {problemsTitle(data)}
          </summary>
          <ul className="mt-2 space-y-1">
            {data.problems.map((p) => (
              <li key={p.productId}>
                <span className="font-medium">{p.productName || p.productId}</span>
                <span className="text-muted-foreground">
                  {' — '}
                  {p.status === 'retrying' ? `tentando de novo: ${p.message}` : p.message}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {data.enabled && <BlingStock companyId={companyId} />}
    </div>
  )
}

/**
 * Barra da rodada de "Enviar produtos" (X de Y). Alterações avulsas, fora de
 * uma rodada, mostram só quantas faltam.
 */
function SyncProgress({ data }: { data: BlingProductSync }) {
  const pending = data.counts.pending
  const total = data.run?.total ?? 0
  const inRun = total >= pending && total > 0
  const done = inRun ? total - pending : 0
  const percent = inRun ? Math.round((done / total) * 100) : null

  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1.5 font-medium">
        <LoaderCircle className="size-4 shrink-0 animate-spin text-info" aria-hidden />
        {inRun
          ? `Enviando produtos ao Bling: ${done} de ${total}`
          : `Enviando ${pending} ${pending === 1 ? 'alteração' : 'alterações'} ao Bling`}
      </p>
      {percent !== null && (
        <div
          className="h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Envio de produtos ao Bling"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {data.retrying > 0
          ? `${data.retrying} ${data.retrying === 1 ? 'produto aguarda' : 'produtos aguardam'} nova tentativa (o Bling não respondeu). `
          : ''}
        Você pode sair desta tela: o envio continua no servidor.
      </p>
    </div>
  )
}

/** "12 produtos no Bling · 1 com erro · 2 não enviados." */
function countsText(data: BlingProductSync): string {
  const { synced, error, skipped } = data.counts
  const parts = [`${synced} ${synced === 1 ? 'produto' : 'produtos'} no Bling`]
  if (error > 0) parts.push(`${error} com erro`)
  if (skipped > 0) parts.push(`${skipped} não ${skipped === 1 ? 'enviado' : 'enviados'}`)
  return `${parts.join(' · ')}.`
}

function problemsTitle(data: BlingProductSync): string {
  const n = data.problems.length
  return n === 1 ? 'Ver 1 produto com pendência' : `Ver os ${n} produtos com pendência`
}
