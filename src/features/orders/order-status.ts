import type { OrderChannel, OrderStatus } from './orders-api'

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: 'Aguardando pagamento',
  paid: 'Pago',
  ready_to_ship: 'Pronto para envio',
  shipped: 'Enviado',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
  returned: 'Devolvido',
}

/** Ordem das abas de status na lista. */
export const STATUS_TABS: OrderStatus[] = [
  'pending_payment',
  'paid',
  'ready_to_ship',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
]

export type StatusTone = 'warning' | 'info' | 'success' | 'muted' | 'destructive'

/** Cor do selo de status. */
export const STATUS_TONE: Record<OrderStatus, StatusTone> = {
  pending_payment: 'warning',
  paid: 'info',
  ready_to_ship: 'info',
  shipped: 'info',
  delivered: 'success',
  cancelled: 'muted',
  returned: 'destructive',
}

export const CHANNEL_LABELS: Record<OrderChannel, string> = {
  manual: 'Manual',
  mercadolivre: 'Mercado Livre',
  shopee: 'Shopee',
  nuvemshop: 'Nuvemshop',
}

/** Canais dos filtros de pedidos e financeiro: a Shopee entra quando tiver conector. */
export const FILTER_CHANNELS: OrderChannel[] = ['manual', 'mercadolivre', 'nuvemshop']

export interface StatusAction {
  to: OrderStatus
  label: string
  /** Ações que desfazem a venda: pedem confirmação. */
  destructive: boolean
  /** Explicação mostrada na confirmação. */
  confirm?: string
}

const ACTIONS: Record<OrderStatus, Omit<StatusAction, 'to'>> = {
  pending_payment: { label: 'Aguardando pagamento', destructive: false },
  paid: { label: 'Confirmar pagamento', destructive: false },
  ready_to_ship: { label: 'Pronto para envio', destructive: false },
  shipped: { label: 'Marcar como enviado', destructive: false },
  delivered: { label: 'Marcar como entregue', destructive: false },
  cancelled: { label: 'Cancelar pedido', destructive: true },
  returned: { label: 'Registrar devolução', destructive: true },
}

/**
 * Botões de status do pedido, na ordem: avanços primeiro, depois cancelar ou
 * devolver. A confirmação explica o efeito no estoque.
 */
export function statusActions(current: OrderStatus, next: OrderStatus[]): StatusAction[] {
  const paid = current !== 'pending_payment'
  return next
    .map((to) => {
      const action: StatusAction = { to, ...ACTIONS[to] }
      if (to === 'cancelled') {
        action.confirm = paid
          ? 'O pedido será cancelado e os itens voltam para o estoque. O valor pago fica como reembolso pendente até você registrar a devolução ao cliente.'
          : 'O pedido será cancelado. Como ainda não foi pago, o estoque não muda.'
      }
      if (to === 'returned') {
        action.confirm =
          'Os itens voltam para o estoque e o valor pago fica como reembolso pendente. Se algum item voltou com defeito, registre a saída depois na tela de Estoque.'
      }
      return action
    })
    .sort((a, b) => Number(a.destructive) - Number(b.destructive))
}
