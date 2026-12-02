import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { catalogApi, type ListProductsParams } from './catalog-api'

export const catalogKeys = {
  all: ['catalog'] as const,
  lists: () => [...catalogKeys.all, 'products'] as const,
  list: (params: ListProductsParams) => [...catalogKeys.lists(), params] as const,
  detail: (id: string) => [...catalogKeys.all, 'product', id] as const,
  variantOptions: (search: string) => [...catalogKeys.all, 'variant-options', search] as const,
}

export function useProducts(params: ListProductsParams) {
  return useQuery({
    queryKey: catalogKeys.list(params),
    queryFn: ({ signal }) => catalogApi.list(params, signal),
    // Mantém a lista anterior na tela enquanto a próxima página/busca carrega.
    placeholderData: keepPreviousData,
  })
}

export function useProduct(id: string | undefined) {
  return useQuery({
    queryKey: catalogKeys.detail(id ?? ''),
    queryFn: ({ signal }) => catalogApi.get(id ?? '', signal),
    enabled: !!id,
  })
}

export function useVariantOptions(search: string, enabled: boolean) {
  return useQuery({
    queryKey: catalogKeys.variantOptions(search),
    queryFn: ({ signal }) => catalogApi.searchVariants(search, signal),
    enabled,
    placeholderData: keepPreviousData,
  })
}
