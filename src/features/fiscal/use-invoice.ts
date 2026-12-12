import { useQuery } from '@tanstack/react-query'
import { INVOICE_POLL_MS } from './invoice'
import { nfeApi, type InvoiceView } from './nfe-api'

export const invoiceKey = (orderId: string) => ['nfe-invoice', orderId] as const

/** Emitindo ou cancelando: o resultado ainda vai chegar do provedor. */
export function invoiceBusy(invoice: InvoiceView | null | undefined): boolean {
  return invoice?.status === 'processing' || invoice?.cancellation?.status === 'processing'
}

/** NF-e do pedido; consulta de novo enquanto emite ou cancela. */
export function useOrderInvoice(orderId: string) {
  return useQuery({
    queryKey: invoiceKey(orderId),
    queryFn: ({ signal }) => nfeApi.invoice(orderId, signal),
    refetchInterval: (q) => (invoiceBusy(q.state.data?.invoice) ? INVOICE_POLL_MS : false),
  })
}
