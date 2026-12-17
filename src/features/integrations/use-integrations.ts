import { useQuery } from '@tanstack/react-query'
import { integrationsApi } from './integrations-api'

export const integrationKeys = {
  all: ['integrations'] as const,
  meliAccounts: () => [...integrationKeys.all, 'mercadolivre', 'accounts'] as const,
  nuvemshopStores: () => [...integrationKeys.all, 'nuvemshop', 'stores'] as const,
  blingAccounts: () => [...integrationKeys.all, 'bling', 'accounts'] as const,
  blingProductSync: (companyId: string) =>
    [...integrationKeys.all, 'bling', 'products', companyId] as const,
  blingStockSync: (companyId: string) =>
    [...integrationKeys.all, 'bling', 'stock', companyId] as const,
  blingOrderSync: (companyId: string) =>
    [...integrationKeys.all, 'bling', 'orders', companyId] as const,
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

export function useBlingAccounts() {
  return useQuery({
    queryKey: integrationKeys.blingAccounts(),
    queryFn: ({ signal }) => integrationsApi.blingAccounts(signal),
  })
}

export function useBlingProductSync(companyId: string) {
  return useQuery({
    queryKey: integrationKeys.blingProductSync(companyId),
    queryFn: ({ signal }) => integrationsApi.blingProductSync(companyId, signal),
    // Produtos na fila: acompanha até terminar.
    refetchInterval: (query) => ((query.state.data?.counts.pending ?? 0) > 0 ? 3000 : false),
  })
}

export function useBlingStockSync(companyId: string) {
  return useQuery({
    queryKey: integrationKeys.blingStockSync(companyId),
    queryFn: ({ signal }) => integrationsApi.blingStockSync(companyId, signal),
    // Saldos na fila: acompanha até terminar.
    refetchInterval: (query) => ((query.state.data?.counts.pending ?? 0) > 0 ? 3000 : false),
  })
}

export function useBlingOrderSync(companyId: string) {
  return useQuery({
    queryKey: integrationKeys.blingOrderSync(companyId),
    queryFn: ({ signal }) => integrationsApi.blingOrderSync(companyId, signal),
    // Pedidos na fila: acompanha até terminar.
    refetchInterval: (query) => ((query.state.data?.counts.pending ?? 0) > 0 ? 3000 : false),
  })
}
