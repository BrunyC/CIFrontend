import { useQuery } from '@tanstack/react-query'
import { nfeApi } from '@/features/fiscal/nfe-api'
import { ordersApi } from '@/features/orders/orders-api'
import {
  useClaimsSummary,
  useConversationsSummary,
  useQuestionsSummary,
} from '@/features/messages/use-messages'

const REFRESH_MS = 60_000

export interface NavCounter {
  count: number
  /** Texto para leitores de tela e dica ao passar o mouse. */
  label: string
  tone: 'action' | 'warning'
}

/**
 * Contadores do menu lateral: pedidos pagos a enviar, pedidos com pendência
 * para a nota e mensagens (perguntas sem resposta, conversas não lidas e reclamações abertas). Mesmas consultas da Visão geral (o
 * cache é compartilhado).
 */
export function useNavCounters(): Record<string, NavCounter | undefined> {
  const orders = useQuery({
    queryKey: ['orders', 'list', { pageSize: 1 }],
    queryFn: ({ signal }) => ordersApi.list({ pageSize: 1 }, signal),
    refetchInterval: REFRESH_MS,
  })
  const nfe = useQuery({
    queryKey: ['nfe-pending'],
    queryFn: ({ signal }) => nfeApi.pending(signal),
    refetchInterval: REFRESH_MS,
  })

  const questions = useQuestionsSummary()
  const conversations = useConversationsSummary()
  const claims = useClaimsSummary()

  const toShip = orders.data ? orders.data.counts.paid + orders.data.counts.ready_to_ship : 0
  const invoice = nfe.data?.orders.length ?? 0
  const unanswered = questions.data?.unanswered ?? 0
  const stale = questions.data?.stale ?? 0
  const unread = conversations.data?.unread ?? 0
  const openClaims = claims.data?.open ?? 0
  const messages = unanswered + unread + openClaims
  return {
    '/pedidos': toShip
      ? { count: toShip, label: `${toShip} pedido(s) pago(s) a enviar`, tone: 'action' }
      : undefined,
    '/mensagens': messages
      ? {
          count: messages,
          label: [
            unanswered &&
              `${unanswered} pergunta(s) sem resposta${stale ? ` (${stale} parada(s) há mais de 1 h)` : ''}`,
            unread && `${unread} conversa(s) não lida(s)`,
            openClaims && `${openClaims} reclamação(ões) aberta(s)`,
          ]
            .filter(Boolean)
            .join(', '),
          tone: 'action',
        }
      : undefined,
    '/nota-fiscal': invoice
      ? { count: invoice, label: `${invoice} pedido(s) com pendência para a nota`, tone: 'warning' }
      : undefined,
  }
}
