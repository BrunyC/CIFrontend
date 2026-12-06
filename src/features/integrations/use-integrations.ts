import { useQuery } from '@tanstack/react-query'
import { integrationsApi } from './integrations-api'

export const integrationKeys = {
  all: ['integrations'] as const,
  meliAccounts: () => [...integrationKeys.all, 'mercadolivre', 'accounts'] as const,
}

export function useMeliAccounts() {
  return useQuery({
    queryKey: integrationKeys.meliAccounts(),
    queryFn: ({ signal }) => integrationsApi.meliAccounts(signal),
  })
}
