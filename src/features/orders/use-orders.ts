import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ordersApi, type ListOrdersParams } from './orders-api'

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (params: ListOrdersParams) => [...orderKeys.lists(), params] as const,
  detail: (id: string) => [...orderKeys.all, 'detail', id] as const,
  products: (search: string) => [...orderKeys.all, 'products', search] as const,
}

export function useOrders(params: ListOrdersParams) {
  return useQuery({
    queryKey: orderKeys.list(params),
    queryFn: ({ signal }) => ordersApi.list(params, signal),
    // Mantém a lista anterior na tela enquanto a próxima página/busca carrega.
    placeholderData: keepPreviousData,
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
