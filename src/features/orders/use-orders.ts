import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ApiError } from '@/lib/api'
import { hasProcessing } from './order-invoice'
import { ordersApi, type ListOrdersParams } from './orders-api'

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (params: ListOrdersParams) => [...orderKeys.lists(), params] as const,
  detail: (id: string) => [...orderKeys.all, 'detail', id] as const,
  products: (search: string) => [...orderKeys.all, 'products', search] as const,
  postalCode: (zipCode: string) => [...orderKeys.all, 'postal-code', zipCode] as const,
}

export function useOrders(params: ListOrdersParams) {
  return useQuery({
    queryKey: orderKeys.list(params),
    queryFn: ({ signal }) => ordersApi.list(params, signal),
    // Mantém a lista anterior na tela enquanto a próxima página/busca carrega.
    placeholderData: keepPreviousData,
    // Nota emitindo: confere de novo até a SEFAZ responder.
    refetchInterval: (q) => (hasProcessing(q.state.data?.items) ? 3000 : false),
  })
}

export function useOrder(id: string | undefined) {
  return useQuery({
    queryKey: orderKeys.detail(id ?? ''),
    queryFn: ({ signal }) => ordersApi.get(id ?? '', signal),
    enabled: !!id,
    // Pago agora: o estoque confere o saldo em segundo plano; acompanha até responder.
    refetchInterval: (query) => (query.state.data?.stockStatus === 'pending' ? 1500 : false),
  })
}

/** Produtos (com kits) para lançar no pedido. */
export function useSellableProducts(search: string, enabled: boolean) {
  return useQuery({
    queryKey: orderKeys.products(search),
    queryFn: ({ signal }) => ordersApi.searchProducts(search, signal),
    enabled,
    placeholderData: keepPreviousData,
  })
}

/**
 * Endereço do CEP (8 dígitos). null quando o CEP não existe; erro quando a
 * consulta está indisponível (o vendedor preenche à mão).
 */
export function usePostalCode(zipCode: string) {
  return useQuery({
    queryKey: orderKeys.postalCode(zipCode),
    queryFn: async ({ signal }) => {
      try {
        return await ordersApi.lookupPostalCode(zipCode, signal)
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null
        throw err
      }
    },
    enabled: zipCode.length === 8,
    staleTime: Infinity,
    retry: false,
  })
}
