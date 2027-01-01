import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { inventoryApi, type ListStockParams } from './inventory-api'

const HISTORY_PAGE_SIZE = 20

export const inventoryKeys = {
  all: ['inventory'] as const,
  stock: (params: ListStockParams) => [...inventoryKeys.all, 'stock', params] as const,
  history: (variantId: string) => [...inventoryKeys.all, 'movements', variantId] as const,
}

export function useStock(params: ListStockParams) {
  return useQuery({
    queryKey: inventoryKeys.stock(params),
    queryFn: ({ signal }) => inventoryApi.stock(params, signal),
    // Mantém a lista anterior na tela enquanto a próxima página/busca carrega.
    placeholderData: keepPreviousData,
  })
}

/** Histórico de um SKU, mais recentes primeiro, carregando mais sob demanda. */
export function useStockHistory(variantId: string | undefined) {
  return useInfiniteQuery({
    queryKey: inventoryKeys.history(variantId ?? ''),
    queryFn: ({ pageParam, signal }) =>
      inventoryApi.movements({ variantId, page: pageParam, pageSize: HISTORY_PAGE_SIZE }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
    enabled: !!variantId,
  })
}

/** Estoque acabando em até `days` dias (padrão da empresa em Automações). */
export function useRunningOut(days: number | undefined) {
  return useQuery({
    queryKey: [...inventoryKeys.all, 'running-out', days] as const,
    queryFn: ({ signal }) => inventoryApi.runningOut(days as number, signal),
    enabled: days !== undefined,
    staleTime: 5 * 60_000,
  })
}

/** Disponível de alguns SKUs (ex.: os itens de um pedido), por id da variação. */
export function useAvailability(ids: string[]) {
  const sorted = [...new Set(ids)].sort()
  return useQuery({
    queryKey: [...inventoryKeys.all, 'availability', sorted] as const,
    queryFn: async ({ signal }) => {
      const page = await inventoryApi.stock({ ids: sorted, pageSize: 100 }, signal)
      return new Map(page.items.map((row) => [row.variantId, row.available]))
    },
    enabled: sorted.length > 0,
    placeholderData: keepPreviousData,
  })
}
