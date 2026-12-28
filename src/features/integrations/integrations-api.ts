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
  disconnectReason: 'revoked' | 'user_request' | 'token_invalid' | 'account_closed' | null
  /**
   * Usa o modelo novo de anúncios do ML (cada variação como anúncio da mesma
   * família). false = a plataforma ainda não publica nela; null = não conferido.
   */
  userProductSeller: boolean | null
  /** Mercado Envios ativo. false = a plataforma não publica nesta conta; null = não conferido. */
  mercadoEnvios: boolean | null
  /** Conferências que recuperam o que os avisos do ML não trouxeram. */
  checks: MeliAccountChecks
}

export interface MeliAccountChecks {
  ordersCheckedAt: string | null
  itemsCheckedAt: string | null
  /** Anúncios conferidos na última vez. */
  itemsQueued: number
  missedFeedsCheckedAt: string | null
  missedFeedsError: string | null
  /** Última vez que avisos perdidos foram recuperados. */
  lastRecovery: { at: string; count: number } | null
  /** Há uma conferência pedida ou em andamento. */
  running: boolean
}

/** Loja da Nuvemshop ligada à empresa (sem token). */
export interface NuvemshopStore {
  storeId: string
  name: string
  url: string | null
  status: 'active' | 'disconnected'
  connectedAt: string
  disconnectedAt: string | null
  /** Por que caiu: app desinstalado na Nuvemshop, pedido do vendedor ou encerramento da conta. */
  disconnectReason: 'revoked' | 'user_request' | 'token_invalid' | 'account_closed' | null
  /** false = o aviso de desinstalação não foi cadastrado na loja. */
  webhooksRegistered: boolean
}

/** Conta do Bling (ERP) ligada à empresa (sem tokens). */
export interface BlingAccount {
  companyId: string
  name: string
  status: 'active' | 'disconnected'
  connectedAt: string
  disconnectedAt: string | null
  /** Por que caiu: pedido do vendedor, acesso recusado pelo Bling ou encerramento da conta. */
  disconnectReason: 'revoked' | 'user_request' | 'token_invalid' | 'account_closed' | null
}

/** Situação do envio de produtos da plataforma ao Bling. */
export interface BlingProductSync {
  /** Ligado depois do primeiro "Enviar produtos ao Bling": alterações vão sozinhas. */
  enabled: boolean
  /** Último "Enviar produtos": quando e quantos entraram na fila. */
  run: { startedAt: string; total: number } | null
  counts: { pending: number; synced: number; error: number; skipped: number }
  /** Na fila esperando nova tentativa (o Bling falhou ou a conta caiu). */
  retrying: number
  /** Recusados pelo Bling, que não vão para lá (ex.: kit com variações) ou esperando nova tentativa. */
  problems: Array<{
    productId: string
    productName: string
    status: 'error' | 'skipped' | 'retrying'
    message: string
  }>
}

/** Saldo enviado ao Bling (o estoque da plataforma manda; o Bling só recebe). */
export interface BlingStockSync {
  /** Depósito do Bling que recebe o saldo (null até o primeiro envio). */
  deposit: { id: number; name: string } | null
  counts: { pending: number; synced: number; error: number; skipped: number }
  /** Na fila esperando nova tentativa (o Bling falhou ou a conta caiu). */
  retrying: number
  /** Recusados, SKUs que ainda não estão no Bling ou esperando nova tentativa. */
  problems: Array<{
    variantId: string
    sku: string
    productName: string
    status: 'error' | 'skipped' | 'retrying'
    message: string
  }>
}

/** Pedidos da plataforma levados ao Bling como pedidos de venda. */
export interface BlingOrderSync {
  enabled: boolean
  /** Pedidos criados a partir daqui vão ao Bling. */
  startedAt: string | null
  counts: { pending: number; waiting: number; synced: number; error: number; skipped: number }
  /** Na fila esperando nova tentativa (o Bling falhou ou a conta caiu). */
  retrying: number
  problems: Array<{
    orderId: string
    orderNumber: number
    status: 'error' | 'retrying'
    message: string
  }>
  /** Compradores apagados (LGPD) anonimizados também no Bling. */
  privacy: {
    done: number
    pending: number
    problems: Array<{ orderNumbers: number[]; status: 'error' | 'retrying'; message: string }>
  }
}

export const integrationsApi = {
  meliAccounts: (signal?: AbortSignal) =>
    api<MeliAccount[]>('/integrations/mercadolivre/accounts', { signal }),

  /**
   * URL de autorização do ML para conectar uma conta NOVA (o gateway grava o cookie que amarra
   * o fluxo a este navegador). Contas que já estão na empresa são recusadas no retorno.
   */
  authorizeMeli: () =>
    api<{ authorizationUrl: string }>('/integrations/mercadolivre/authorize', { method: 'POST' }),

  /** URL de autorização do ML que só aceita de volta esta conta (botão Reconectar). */
  reconnectMeli: (mlUserId: string) =>
    api<{ authorizationUrl: string }>(
      `/integrations/mercadolivre/accounts/${encodeURIComponent(mlUserId)}/reconnect`,
      { method: 'POST' },
    ),

  disconnectMeli: (mlUserId: string) =>
    api<void>(`/integrations/mercadolivre/accounts/${encodeURIComponent(mlUserId)}`, {
      method: 'DELETE',
    }),

  /** Confere agora pedidos, avisos perdidos e anúncios (em segundo plano). */
  checkMeli: (mlUserId: string) =>
    api<void>(`/integrations/mercadolivre/accounts/${encodeURIComponent(mlUserId)}/check`, {
      method: 'POST',
    }),

  /** Importa de novo os pedidos dos últimos 30 dias (em segundo plano). */
  syncMeliOrders: (mlUserId: string) =>
    api<void>(`/integrations/mercadolivre/accounts/${encodeURIComponent(mlUserId)}/orders/sync`, {
      method: 'POST',
    }),

  nuvemshopStores: (signal?: AbortSignal) =>
    api<NuvemshopStore[]>('/integrations/nuvemshop/stores', { signal }),

  /**
   * Link de autorização da Nuvemshop (o gateway grava o cookie que amarra o fluxo a este
   * navegador). Serve para conectar e para reconectar: a Nuvemshop autoriza a loja logada.
   */
  authorizeNuvemshop: () =>
    api<{ authorizationUrl: string }>('/integrations/nuvemshop/authorize', { method: 'POST' }),

  disconnectNuvemshop: (storeId: string) =>
    api<void>(`/integrations/nuvemshop/stores/${encodeURIComponent(storeId)}`, {
      method: 'DELETE',
    }),

  blingAccounts: (signal?: AbortSignal) =>
    api<BlingAccount[]>('/integrations/bling/accounts', { signal }),

  /**
   * Link de autorização do Bling (o gateway grava o cookie que amarra o fluxo a este navegador).
   * Serve para conectar e para reconectar: o Bling autoriza a conta logada.
   */
  authorizeBling: () =>
    api<{ authorizationUrl: string }>('/integrations/bling/authorize', { method: 'POST' }),

  blingProductSync: (companyId: string, signal?: AbortSignal) =>
    api<BlingProductSync>(
      `/integrations/bling/accounts/${encodeURIComponent(companyId)}/products`,
      { signal },
    ),

  blingStockSync: (companyId: string, signal?: AbortSignal) =>
    api<BlingStockSync>(`/integrations/bling/accounts/${encodeURIComponent(companyId)}/stock`, {
      signal,
    }),

  blingOrderSync: (companyId: string, signal?: AbortSignal) =>
    api<BlingOrderSync>(`/integrations/bling/accounts/${encodeURIComponent(companyId)}/orders`, {
      signal,
    }),

  /** Liga (pedidos criados a partir de agora vão ao Bling) ou desliga o envio. */
  setBlingOrderSync: (companyId: string, enabled: boolean) =>
    api<BlingOrderSync>(
      `/integrations/bling/accounts/${encodeURIComponent(companyId)}/orders/${enabled ? 'enable' : 'disable'}`,
      { method: 'POST' },
    ),

  /** Liga o envio automático e põe todos os produtos na fila. */
  startBlingProductSync: (companyId: string) =>
    api<{ queued: number }>(
      `/integrations/bling/accounts/${encodeURIComponent(companyId)}/products/sync`,
      { method: 'POST' },
    ),

  /** Desconecta e revoga o acesso no Bling. */
  disconnectBling: (companyId: string) =>
    api<void>(`/integrations/bling/accounts/${encodeURIComponent(companyId)}`, {
      method: 'DELETE',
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
    already_connected:
      'O Mercado Livre autorizou a conta que está logada no seu navegador, e ela já está conectada aqui. Para conectar uma conta nova: saia (deslogue) da sua conta no site do Mercado Livre, entre com uma conta que ainda não foi conectada e clique em Conectar de novo.',
    use_reconnect:
      'O Mercado Livre autorizou a conta que está logada no seu navegador, e ela já foi conectada aqui antes. Para conectar uma conta nova: saia (deslogue) da sua conta no site do Mercado Livre, entre com uma conta que ainda não foi conectada e clique em Conectar de novo. Para ativar a conta anterior, use Reconectar no cartão dela.',
    wrong_account:
      'O Mercado Livre autorizou outra conta, diferente da que você quer reconectar. Saia (deslogue) da sua conta no site do Mercado Livre, entre com a conta que quer reconectar e clique em Reconectar de novo.',
  }
  return {
    ok: false,
    message: messages[reason ?? ''] ?? 'Não foi possível conectar a conta do Mercado Livre.',
  }
}

/** Resultado do retorno da Nuvemshop (`/integracoes?nuvemshop=...&motivo=...`). */
export function nuvemshopCallbackMessage(
  result: string | null,
  reason: string | null,
): { ok: boolean; message: string } | null {
  if (result === 'conectado') return { ok: true, message: 'Loja da Nuvemshop conectada.' }
  if (result !== 'erro') return null
  const messages: Record<string, string> = {
    denied: 'Você não autorizou o acesso na Nuvemshop. Nada foi conectado.',
    invalid_state:
      'O link de conexão expirou ou foi aberto em outro navegador. Clique em Conectar de novo.',
    already_linked: 'Esta loja da Nuvemshop já está ligada a outra empresa.',
    exchange_failed: 'A Nuvemshop não confirmou a conexão. Tente de novo.',
    unavailable: 'Não foi possível falar com a Nuvemshop agora. Tente de novo em instantes.',
  }
  return {
    ok: false,
    message: messages[reason ?? ''] ?? 'Não foi possível conectar a loja da Nuvemshop.',
  }
}

/** Resultado do retorno do Bling (`/integracoes?bling=...&motivo=...`). */
export function blingCallbackMessage(
  result: string | null,
  reason: string | null,
): { ok: boolean; message: string } | null {
  if (result === 'conectado') return { ok: true, message: 'Conta do Bling conectada.' }
  if (result !== 'erro') return null
  const messages: Record<string, string> = {
    denied: 'Você não autorizou o acesso no Bling. Nada foi conectado.',
    invalid_state:
      'O link de conexão expirou ou foi aberto em outro navegador. Clique em Conectar de novo.',
    already_linked: 'Esta conta do Bling já está ligada a outra empresa.',
    no_refresh_token: 'O Bling não liberou o acesso contínuo à conta. Tente conectar de novo.',
    exchange_failed: 'O Bling não confirmou a conexão. Tente de novo.',
    unavailable: 'Não foi possível falar com o Bling agora. Tente de novo em instantes.',
  }
  return {
    ok: false,
    message: messages[reason ?? ''] ?? 'Não foi possível conectar a conta do Bling.',
  }
}

/** "agora", "há 5 min", "há 3 h", "há 2 dias". */
export function timeAgo(iso: string, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000))
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `há ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `há ${hours} h`
  const days = Math.floor(hours / 24)
  return `há ${days} ${days === 1 ? 'dia' : 'dias'}`
}

/** Linhas da situação das conferências da conta (para o cartão em Integrações). */
export function checksSummary(checks: MeliAccountChecks, now: Date): string[] {
  const when = (iso: string | null) => (iso ? timeAgo(iso, now) : 'ainda não')
  const lines = [
    `Conferência: pedidos ${when(checks.ordersCheckedAt)} · anúncios ${when(checks.itemsCheckedAt)}` +
      (checks.itemsCheckedAt && checks.itemsQueued > 0
        ? ` (${checks.itemsQueued} ${checks.itemsQueued === 1 ? 'anúncio' : 'anúncios'})`
        : '') +
      ` · avisos perdidos ${when(checks.missedFeedsCheckedAt)}`,
  ]
  if (checks.lastRecovery) {
    const n = checks.lastRecovery.count
    lines.push(
      `${n} ${n === 1 ? 'aviso perdido recuperado' : 'avisos perdidos recuperados'} ${timeAgo(checks.lastRecovery.at, now)}`,
    )
  }
  return lines
}
