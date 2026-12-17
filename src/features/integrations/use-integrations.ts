import { useQuery } from '@tanstack/react-query'
import { integrationsApi } from './integrations-api'

export const integrationKeys = {
  all: ['integrations'] as const,
  meliAccounts: () => [...integrationKeys.all, 'mercadolivre', 'accounts'] as const,
  nuvemshopStores: () => [...integrationKeys.all, 'nuvemshop', 'stores'] as const,
}

export function useMeliAccounts() {
  return useQuery({
    queryKey: integrationKeys.meliAccounts(),
    queryFn: ({ signal }) => integrationsApi.meliAccounts(signal),
    // Conferência em andamento: acompanha até terminar.
    refetchInterval: (query) =>
      query.state.data?.some((a) => a.status === 'active' && a.checks?.running) ? 3000 : false,
  })
}

export function useNuvemshopStores() {
  return useQuery({
    queryKey: integrationKeys.nuvemshopStores(),
    queryFn: ({ signal }) => integrationsApi.nuvemshopStores(signal),
  })
}
