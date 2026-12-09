import { useQueryClient } from '@tanstack/react-query'
import { CirclePause, CirclePlay, LoaderCircle, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useCan } from '@/features/auth/permissions'
import { listingKeys, listingsApi, type ListingView } from './listings-api'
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
