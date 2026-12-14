import { useQueryClient } from '@tanstack/react-query'
import { CircleAlert, CircleCheck, LoaderCircle, Rocket, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MercadoEnviosAlert } from '@/features/integrations/mercado-envios-alert'
import { useMeliAccounts } from '@/features/integrations/use-integrations'
import { listingKeys, listingsApi, type ListingRow } from './listings-api'
import { isReadyRow, publishFailureOf, type PublishFailure } from './publication'

/** Publicações ao mesmo tempo (cada uma envia fotos e cria itens no ML). */
const CONCURRENCY = 2

interface Outcome {
  row: ListingRow
  /** null = publicado por completo. */
  failure: PublishFailure | null
  /** Parte das variações entrou no ML. */
  partial: boolean
}

type Phase = 'confirm' | 'running' | 'done'

/**
 * Publica no Mercado Livre os rascunhos selecionados que estão prontos, um
 * pouco de cada vez, mostrando o progresso e o motivo de cada falha.
 */
export function BulkPublishDialog({
  open,
  onOpenChange,
  rows,
  onFinished,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  rows: ListingRow[]
  /** Ids que não foram publicados (continuam selecionados para tentar de novo). */
  onFinished: (failedIds: string[]) => void
}) {
  const queryClient = useQueryClient()
  const accounts = useMeliAccounts()
  const [phase, setPhase] = useState<Phase>('confirm')
  const [chosen, setChosen] = useState('')
  const [outcomes, setOutcomes] = useState<Outcome[]>([])
  /** Quantos entraram na publicação (a seleção muda ao terminar). */
  const [total, setTotal] = useState(0)

  const ready = rows.filter(isReadyRow)
  const skipped = rows.length - ready.length
  const active = accounts.data?.filter((a) => a.status === 'active') ?? []
  const account = active.length === 1 ? active[0] : active.find((a) => a.mlUserId === chosen)
  const published = outcomes.filter((o) => !o.failure).length
  const partial = outcomes.filter((o) => o.partial)
  const failed = outcomes.filter((o) => o.failure && !o.partial)

  function close(next: boolean) {
    if (phase === 'running') return
    if (!next) {
      setPhase('confirm')
      setOutcomes([])
    }
    onOpenChange(next)
  }

  async function run() {
    if (!account) return
    setPhase('running')
    setOutcomes([])
    setTotal(ready.length)
    const results: Outcome[] = []
    const queue = [...ready]
    async function worker() {
      for (let row = queue.shift(); row; row = queue.shift()) {
        let outcome: Outcome
        try {
          const saved = await listingsApi.publish(row.id, account?.mlUserId)
          queryClient.setQueryData(listingKeys.detail(row.id), saved)
          outcome = saved.publishError
            ? {
                row,
                failure: { message: saved.publishError.message, causes: saved.publishError.causes },
                partial: true,
              }
            : { row, failure: null, partial: false }
        } catch (err) {
          outcome = { row, failure: publishFailureOf(err), partial: false }
          void queryClient.invalidateQueries({ queryKey: listingKeys.detail(row.id) })
        }
        results.push(outcome)
        setOutcomes([...results])
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, ready.length) }, worker))
    await queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
    setPhase('done')
    onFinished([
      ...results.filter((o) => o.failure && !o.partial).map((o) => o.row.id),
      ...rows.filter((r) => !isReadyRow(r)).map((r) => r.id),
    ])
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {phase === 'done' ? 'Publicação concluída' : 'Publicar no Mercado Livre'}
          </DialogTitle>
          <DialogDescription>
            {phase === 'confirm'
              ? ready.length === 0
                ? 'Nenhum dos rascunhos selecionados está pronto para publicar.'
                : `${ready.length === 1 ? '1 rascunho pronto será publicado' : `${ready.length} rascunhos prontos serão publicados`}. Cada variação vira um anúncio da mesma família, com a quantidade disponível no Estoque. Depois de publicados, não podem mais ser editados por aqui.`
              : phase === 'running'
                ? 'Não feche esta janela até terminar.'
                : 'Veja abaixo o resultado de cada rascunho.'}
          </DialogDescription>
        </DialogHeader>

        {phase === 'confirm' && (
          <>
            {skipped > 0 && (
              <Alert variant="warning">
                <TriangleAlert />
                <AlertDescription>
                  {skipped === 1
                    ? '1 rascunho selecionado tem pendências e ficará de fora.'
                    : `${skipped} rascunhos selecionados têm pendências e ficarão de fora.`}
                </AlertDescription>
              </Alert>
            )}
            {ready.length > 0 &&
              (accounts.isPending ? (
                <p className="text-sm text-muted-foreground">Carregando contas...</p>
              ) : active.length === 0 ? (
                <Alert variant="warning">
                  <CircleAlert />
                  <AlertDescription>
                    Nenhuma conta do Mercado Livre conectada.{' '}
                    <Link to="/integracoes" className="font-medium underline underline-offset-4">
                      Conecte em Integrações
                    </Link>
                    .
                  </AlertDescription>
                </Alert>
              ) : active.length === 1 ? (
                <p className="text-sm">
                  Conta: <span className="font-medium">{active[0].nickname}</span>
                </p>
              ) : (
                <Field>
                  <FieldLabel htmlFor="bulk-publish-account">Conta do Mercado Livre</FieldLabel>
                  <Select value={chosen} onValueChange={setChosen}>
                    <SelectTrigger id="bulk-publish-account" className="w-full">
                      <SelectValue placeholder="Escolha a conta" />
                    </SelectTrigger>
                    <SelectContent>
                      {active.map((a) => (
                        <SelectItem key={a.mlUserId} value={a.mlUserId}>
                          {a.nickname}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              ))}
            <MercadoEnviosAlert account={account} />
          </>
        )}

        {phase !== 'confirm' && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              {phase === 'running' ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <CircleCheck className="size-4 text-success" />
              )}
              <span>
                {outcomes.length} de {total} processados · {published} publicados
                {partial.length > 0 && ` · ${partial.length} incompletos`}
                {failed.length > 0 && ` · ${failed.length} com erro`}
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={outcomes.length}
            >
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${total ? (outcomes.length / total) * 100 : 0}%` }}
              />
            </div>
            {[...failed, ...partial].length > 0 && (
              <ul className="max-h-60 space-y-2 overflow-y-auto">
                {[...failed, ...partial].map(({ row, failure, partial: isPartial }) => (
                  <li key={row.id} className="rounded-md border p-2">
                    <Link
                      to={`/anuncios/${row.id}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {row.title}
                    </Link>
                    <p className={isPartial ? 'text-warning-foreground' : 'text-destructive'}>
                      {isPartial ? 'Parte das variações não entrou: ' : ''}
                      {failure?.message}
                    </p>
                    {failure && failure.causes.length > 0 && (
                      <ul className="mt-1 list-disc pl-4 text-muted-foreground">
                        {failure.causes.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <DialogFooter>
          {phase === 'confirm' ? (
            <>
              <Button variant="outline" onClick={() => close(false)}>
                Cancelar
              </Button>
              <Button
                onClick={() => void run()}
                disabled={ready.length === 0 || !account || account.mercadoEnvios === false}
              >
                <Rocket />
                {ready.length === 1 ? 'Publicar 1 rascunho' : `Publicar ${ready.length} rascunhos`}
              </Button>
            </>
          ) : (
            <Button onClick={() => close(false)} disabled={phase === 'running'}>
              {phase === 'running' ? 'Publicando...' : 'Fechar'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
