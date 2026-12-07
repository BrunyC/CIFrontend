import { api } from '@/lib/api'

/** Conta do Mercado Livre ligada à empresa (sem tokens). */
export interface MeliAccount {
  mlUserId: string
  nickname: string
  siteId: string
  status: 'active' | 'disconnected'
  connectedAt: string
  disconnectedAt: string | null
  /** Por que caiu: acesso revogado no ML, pedido do vendedor ou token inválido. */
  disconnectReason: 'revoked' | 'user_request' | 'token_invalid' | null
}

export const integrationsApi = {
  meliAccounts: (signal?: AbortSignal) =>
    api<MeliAccount[]>('/integrations/mercadolivre/accounts', { signal }),

  /** URL de autorização do ML (o gateway grava o cookie que amarra o fluxo a este navegador). */
  authorizeMeli: () =>
    api<{ authorizationUrl: string }>('/integrations/mercadolivre/authorize', { method: 'POST' }),

  disconnectMeli: (mlUserId: string) =>
    api<void>(`/integrations/mercadolivre/accounts/${encodeURIComponent(mlUserId)}`, {
      method: 'DELETE',
    }),

  /** Importa de novo os pedidos dos últimos 30 dias (em segundo plano). */
  syncMeliOrders: (mlUserId: string) =>
    api<void>(`/integrations/mercadolivre/accounts/${encodeURIComponent(mlUserId)}/orders/sync`, {
      method: 'POST',
    }),
}

/** Resultado do retorno do ML (`/integracoes?mercadolivre=...&motivo=...`). */
export function callbackMessage(
  result: string | null,
  reason: string | null,
): { ok: boolean; message: string } | null {
  if (result === 'conectado') return { ok: true, message: 'Conta do Mercado Livre conectada.' }
  if (result !== 'erro') return null
  const messages: Record<string, string> = {
    denied: 'Você não autorizou o acesso no Mercado Livre. Nada foi conectado.',
    invalid_state:
      'O link de conexão expirou ou foi aberto em outro navegador. Clique em Conectar de novo.',
    already_linked: 'Esta conta do Mercado Livre já está ligada a outra empresa.',
    missing_permissions:
      'Faltaram permissões: no Mercado Livre, autorize todos os acessos pedidos.',
    exchange_failed: 'O Mercado Livre não confirmou a conexão. Tente de novo.',
    unavailable: 'Não foi possível falar com o Mercado Livre agora. Tente de novo em instantes.',
  }
  return {
    ok: false,
    message: messages[reason ?? ''] ?? 'Não foi possível conectar a conta do Mercado Livre.',
  }
}
