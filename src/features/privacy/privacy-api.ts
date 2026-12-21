import { api } from '@/lib/api'
import type { OrderChannel } from '@/features/orders/orders-api'

/**
 * Pedido de privacidade (LGPD) de um comprador, vindo do canal: apagar os dados
 * (feito sozinho, fica como registro) ou entregar ao comprador o que a loja guarda.
 */
export interface PrivacyRequest {
  id: string
  kind: 'erasure' | 'access'
  channel: OrderChannel
  accountId: string
  /** No apagar, só o id no canal (o resto foi apagado). */
  buyer: {
    externalId: string | null
    email: string | null
    phone: string | null
    document: string | null
  }
  orders: Array<{ id: string; number: number }>
  status: 'pending' | 'done'
  /**
   * Apagar: pedidos alterados, quantos mantiveram os dados pela NF-e e quantos
   * pela compra concluída (sem `purchaseKept` nos registros antigos).
   */
  erased: { orders: number; fiscalKept: number; purchaseKept?: number } | null
  createdAt: string
  doneAt: string | null
}

export interface PrivacyRequestsPage {
  items: PrivacyRequest[]
  /** Pedidos de dados esperando o vendedor. */
  pending: number
}

export const privacyKeys = {
  all: ['privacy-requests'] as const,
}

export const privacyApi = {
  list: (signal?: AbortSignal) => api<PrivacyRequestsPage>('/orders/privacy-requests', { signal }),

  /** Dados do comprador guardados nos pedidos (para entregar a ele). */
  export: (id: string) => api<unknown>(`/orders/privacy-requests/${encodeURIComponent(id)}/export`),

  /** Os dados foram entregues ao comprador. */
  markDone: (id: string) =>
    api<PrivacyRequest>(`/orders/privacy-requests/${encodeURIComponent(id)}/done`, {
      method: 'POST',
    }),
}

/** Nome do arquivo baixado: comprador pelo e-mail ou id, sem caracteres estranhos. */
export function exportFilename(request: Pick<PrivacyRequest, 'buyer' | 'id'>): string {
  const who = (request.buyer.email ?? request.buyer.externalId ?? request.id)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `dados-do-comprador-${who || request.id}.json`
}
