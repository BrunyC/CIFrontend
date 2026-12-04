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
