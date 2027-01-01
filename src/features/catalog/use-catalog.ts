import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ApiError } from '@/lib/api'
import { catalogApi, type ListProductsParams } from './catalog-api'

export const catalogKeys = {
  all: ['catalog'] as const,
  lists: () => [...catalogKeys.all, 'products'] as const,
  list: (params: ListProductsParams) => [...catalogKeys.lists(), params] as const,
  detail: (id: string) => [...catalogKeys.all, 'product', id] as const,
  variantOptions: (search: string) => [...catalogKeys.all, 'variant-options', search] as const,
  ncmSearch: (search: string) => [...catalogKeys.all, 'ncm-search', search] as const,
  ncm: (code: string) => [...catalogKeys.all, 'ncm', code] as const,
  ncmSuggestions: (name: string) => [...catalogKeys.all, 'ncm-suggestions', name] as const,
  classTribs: () => [...catalogKeys.all, 'class-tribs'] as const,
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

/** Busca de NCM (a partir de 2 caracteres). */
export function useNcmSearch(search: string, enabled: boolean) {
  return useQuery({
    queryKey: catalogKeys.ncmSearch(search),
    queryFn: ({ signal }) => catalogApi.searchNcm(search, signal),
    enabled: enabled && search.length >= 2,
    placeholderData: keepPreviousData,
    // As tabelas mudam no máximo uma vez por dia.
    staleTime: 60 * 60_000,
  })
}

/** NCMs prováveis pelo nome do produto (só com o NCM em branco). */
export function useNcmSuggestions(name: string, enabled: boolean) {
  return useQuery({
    queryKey: catalogKeys.ncmSuggestions(name),
    queryFn: ({ signal }) => catalogApi.suggestNcm(name, signal),
    enabled: enabled && name.length >= 3,
    staleTime: 60 * 60_000,
  })
}

/** Descrição e CESTs de um NCM completo (8 dígitos); null se não estiver na tabela. */
export function useNcm(code: string) {
  return useQuery({
    queryKey: catalogKeys.ncm(code),
    queryFn: async ({ signal }) => {
      try {
        return await catalogApi.getNcm(code, signal)
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null
        throw err
      }
    },
    enabled: /^\d{8}$/.test(code),
    staleTime: 60 * 60_000,
  })
}

/** Tabela de cClassTrib (poucas centenas de linhas): carregada uma vez e filtrada na tela. */
export function useClassTribs() {
  return useQuery({
    queryKey: catalogKeys.classTribs(),
    queryFn: ({ signal }) => catalogApi.classTribs(signal),
    staleTime: 60 * 60_000,
  })
}
