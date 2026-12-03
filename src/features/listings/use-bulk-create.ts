import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ApiError } from '@/lib/api'
import { listingKeys, listingsApi, MAX_BULK } from './listings-api'
import { useQueryClient } from '@tanstack/react-query'

/** Inicia a criação de rascunhos em lote e abre a tela de acompanhamento. */
export function useBulkCreate() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [starting, setStarting] = useState(false)

  async function start(productIds: string[]) {
    if (productIds.length === 0) return
    if (productIds.length > MAX_BULK) {
      toast.error(`Escolha no máximo ${MAX_BULK} produtos por vez.`)
      return
    }
    setStarting(true)
    try {
      const job = await listingsApi.bulkCreate(productIds)
      queryClient.setQueryData(listingKeys.bulkJob(job.id), job)
      navigate(`/anuncios/lote/${job.id}`)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível criar os rascunhos.')
    } finally {
      setStarting(false)
    }
  }

  return { start, starting }
}
