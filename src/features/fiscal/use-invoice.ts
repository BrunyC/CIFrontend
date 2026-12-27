import { useQuery, useQueryClient } from '@tanstack/react-query'
import { INVOICE_POLL_MS } from './invoice'
import { nfeApi, type InvoiceView } from './nfe-api'

export const invoiceKey = (orderId: string) => ['nfe-invoice', orderId] as const

/** Emitindo, cancelando ou corrigindo: o resultado ainda vai chegar do provedor. */
export function invoiceBusy(invoice: InvoiceView | null | undefined): boolean {
  return (
    invoice?.status === 'processing' ||
    invoice?.cancellation?.status === 'processing' ||
    !!invoice?.corrections?.some((c) => c.status === 'processing')
  )
}

/** NF-e do pedido; consulta de novo enquanto emite, cancela ou corrige. */
export function useOrderInvoice(orderId: string) {
  return useQuery({
    queryKey: invoiceKey(orderId),
    queryFn: ({ signal }) => nfeApi.invoice(orderId, signal),
    refetchInterval: (q) => (invoiceBusy(q.state.data?.invoice) ? INVOICE_POLL_MS : false),
  })
}

export const returnKey = (orderId: string) => ['nfe-return', orderId] as const

/** Notas de devolução do pedido; consulta de novo enquanto emite ou corrige. */
export function useOrderReturn(orderId: string, enabled: boolean) {
  return useQuery({
    queryKey: returnKey(orderId),
    queryFn: ({ signal }) => nfeApi.returnOverview(orderId, signal),
    enabled,
    refetchInterval: (q) => (q.state.data?.returns.some(invoiceBusy) ? INVOICE_POLL_MS : false),
  })
}

/** "Consultar de novo" do pedido (emissão, devolução, cancelamento, carta). */
export function useOrderRecheck(orderId: string) {
  const queryClient = useQueryClient()
  return async () => {
    try {
      await nfeApi.recheck(orderId)
    } finally {
      void queryClient.invalidateQueries({ queryKey: invoiceKey(orderId) })
      void queryClient.invalidateQueries({ queryKey: returnKey(orderId) })
    }
  }
}
