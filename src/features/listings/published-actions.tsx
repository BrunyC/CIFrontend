import { useQueryClient } from '@tanstack/react-query'
import { CirclePause, CirclePlay, LoaderCircle, RefreshCw, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useCan } from '@/features/auth/permissions'
import { listingKeys, listingsApi, type ListingView } from './listings-api'
import { hasMlChange, mlChangeLines } from './ml-changes'
import { publishFailureOf } from './publication'

/** Grava o anúncio devolvido pelo servidor e atualiza as listas. */
function useListingSaved(id: string) {
  const queryClient = useQueryClient()
  return {
    saved: (view: ListingView) => {
      queryClient.setQueryData(listingKeys.detail(id), view)
      void queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
    },
    /** Depois de uma falha: o anúncio volta com o erro guardado (publishError). */
    reload: () => {
      void queryClient.invalidateQueries({ queryKey: listingKeys.detail(id) })
      void queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
    },
  }
}

/**
 * "Atualizar no Mercado Livre": leva preço, fotos, ficha técnica, garantia e
 * descrição atuais para o anúncio publicado.
 */
export function UpdateOnMlButton({
  listing,
  emphasis = false,
}: {
  listing: ListingView
  /** Destaque (verde) quando há alterações pendentes. */
  emphasis?: boolean
}) {
  const allowed = useCan('listings.publish')
  const { saved, reload } = useListingSaved(listing.id)
  const [busy, setBusy] = useState(false)

  async function run() {
    setBusy(true)
    try {
      saved(await listingsApi.updatePublished(listing.id))
      toast.success('Anúncio atualizado no Mercado Livre')
    } catch (err) {
      toast.error(publishFailureOf(err).message)
      reload()
    } finally {
      setBusy(false)
    }
  }

  if (!allowed) return null
  return (
    <Button type="button" variant={emphasis ? 'default' : 'outline'} onClick={run} disabled={busy}>
      {busy ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
      {busy ? 'Atualizando...' : 'Atualizar no Mercado Livre'}
    </Button>
  )
}

/** Pausar (ninguém compra, dá para voltar) ou reativar o anúncio no ML. */
export function PauseToggleButton({ listing }: { listing: ListingView }) {
  const allowed = useCan('listings.publish')
  const { saved, reload } = useListingSaved(listing.id)
  const [busy, setBusy] = useState(false)
  const paused = listing.status === 'paused'

  async function run() {
    setBusy(true)
    try {
      saved(await (paused ? listingsApi.activate(listing.id) : listingsApi.pause(listing.id)))
      toast.success(
        paused ? 'Anúncio reativado no Mercado Livre' : 'Anúncio pausado no Mercado Livre',
      )
    } catch (err) {
      toast.error(publishFailureOf(err).message)
      reload()
    } finally {
      setBusy(false)
    }
  }

  if (!allowed || listing.status === 'closed' || listing.status === 'draft') return null
  return (
    <Button type="button" variant="outline" onClick={run} disabled={busy}>
      {busy ? <LoaderCircle className="animate-spin" /> : paused ? <CirclePlay /> : <CirclePause />}
      {paused ? 'Reativar' : 'Pausar'}
    </Button>
  )
}

/** Situações que a plataforma consegue devolver ao ML. */
const RESTORABLE = new Set(['active', 'paused'])

/**
 * Aviso de anúncio alterado direto no Mercado Livre: mostra o que mudou e
 * deixa reenviar a versão da plataforma ou ficar com a do ML.
 */
export function MlChangesAlert({ listing }: { listing: ListingView }) {
  const allowed = useCan('listings.publish')
  const { saved, reload } = useListingSaved(listing.id)
  const [busy, setBusy] = useState<'send' | 'keep' | null>(null)
  const changed = listing.mlItems.filter((i) => hasMlChange(i.externalChange))
  if (changed.length === 0) return null

  const priceChanged = changed.some((i) => i.externalChange?.price)
  const befores = [
    ...new Set(
      changed.flatMap((i) => {
        const s = i.externalChange?.status
        return s && RESTORABLE.has(s.before) && RESTORABLE.has(s.ml) ? [s.before] : []
      }),
    ),
  ]
  const restoreTo = befores.length === 1 ? (befores[0] as 'active' | 'paused') : null
  const canSend = listing.status !== 'closed' && (priceChanged || !!restoreTo)

  async function send() {
    setBusy('send')
    try {
      let view: ListingView | null = null
      if (priceChanged) view = await listingsApi.updatePublished(listing.id)
      if (restoreTo) {
        view = await (restoreTo === 'active'
          ? listingsApi.activate(listing.id)
          : listingsApi.pause(listing.id))
      }
      if (view) saved(view)
      toast.success('Versão da plataforma enviada ao Mercado Livre')
    } catch (err) {
      toast.error(publishFailureOf(err).message)
      reload()
    } finally {
      setBusy(null)
    }
  }

  async function keep() {
    setBusy('keep')
    try {
      saved(await listingsApi.dismissMlChanges(listing.id))
      toast.success('Aviso dispensado')
    } catch (err) {
      toast.error(publishFailureOf(err).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Alert variant="warning">
      <TriangleAlert />
      <AlertTitle>Alterado direto no Mercado Livre</AlertTitle>
      <AlertDescription className="space-y-3">
        <ul className="list-disc space-y-0.5 pl-4">
          {changed.flatMap((i) =>
            mlChangeLines(i.externalChange).map((line) => (
              <li key={`${i.mlItemId}-${line}`}>
                {listing.mlItems.length > 1 && <strong>{i.sku}: </strong>}
                {line}
              </li>
            )),
          )}
        </ul>
        <p>
          {canSend
            ? 'Os dados do anúncio valem pelo que está aqui. Envie a versão da plataforma ou fique com o que está no Mercado Livre.'
            : 'A plataforma não consegue desfazer essa mudança. Confira no Mercado Livre e marque como ciente.'}
        </p>
        {allowed && (
          <div className="flex flex-wrap gap-2">
            {canSend && (
              <Button type="button" size="sm" onClick={send} disabled={!!busy}>
                {busy === 'send' ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
                Enviar a versão da plataforma
              </Button>
            )}
            <Button type="button" size="sm" variant="outline" onClick={keep} disabled={!!busy}>
              {busy === 'keep' && <LoaderCircle className="animate-spin" />}
              {canSend ? 'Manter como está no Mercado Livre' : 'Ciente'}
            </Button>
          </div>
        )}
      </AlertDescription>
    </Alert>
  )
}
