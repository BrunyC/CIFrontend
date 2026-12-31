import type {
  BlingAccount,
  MeliAccount,
  NuvemshopStore,
} from '@/features/integrations/integrations-api'

/* ------------------------------------------------------------------ */
/* Primeiros passos                                                    */
/* ------------------------------------------------------------------ */

export interface GettingStartedSources {
  /** Pendências da empresa para a nota (dados cadastrais). */
  companyIssues?: number
  /** Pendências do certificado digital que impedem a nota. */
  certificateIssues?: number
  /** Algum canal de venda (Mercado Livre ou Nuvemshop) conectado. */
  channelConnected?: boolean
  products?: number
  /** Anúncios publicados no Mercado Livre. */
  publishedListings?: number
  /** Pedidos de qualquer canal ou status. */
  orders?: number
}

export interface GettingStartedStep {
  id: string
  label: string
  description: string
  to: string
  done: boolean
}

/**
 * Passos para a conta começar a vender, na ordem de configuração. `null`
 * enquanto alguma fonte não carregou (para não mostrar um passo como
 * pendente só porque a contagem ainda não chegou).
 */
export function gettingStartedSteps(s: GettingStartedSources): GettingStartedStep[] | null {
  const values = [
    s.companyIssues,
    s.certificateIssues,
    s.channelConnected,
    s.products,
    s.publishedListings,
    s.orders,
  ]
  if (values.some((v) => v === undefined)) return null
  return [
    {
      id: 'company',
      label: 'Complete os dados da empresa',
      description: 'Endereço, CNPJ e regime tributário saem na nota fiscal.',
      to: '/empresa',
      done: s.companyIssues === 0,
    },
    {
      id: 'certificate',
      label: 'Envie o certificado digital',
      description: 'O certificado A1 assina as notas fiscais.',
      to: '/nota-fiscal?aba=certificado',
      done: s.certificateIssues === 0,
    },
    {
      id: 'channel',
      label: 'Conecte um canal de venda',
      description: 'Mercado Livre ou Nuvemshop: pedidos e estoque passam a vir sozinhos.',
      to: '/integracoes',
      done: s.channelConnected === true,
    },
    {
      id: 'product',
      label: 'Cadastre o primeiro produto',
      description: 'Com variações, fotos e dados fiscais, num lugar só.',
      to: '/produtos/novo',
      done: (s.products ?? 0) > 0,
    },
    {
      id: 'listing',
      label: 'Publique um anúncio',
      description: 'Do cadastro do produto direto para o Mercado Livre.',
      to: '/anuncios',
      done: (s.publishedListings ?? 0) > 0,
    },
    {
      id: 'order',
      label: 'Receba o primeiro pedido',
      description: 'Vendas dos canais chegam sozinhas; as do balcão você lança aqui.',
      to: '/pedidos/novo',
      done: (s.orders ?? 0) > 0,
    },
  ]
}

/* ------------------------------------------------------------------ */
/* Integrações                                                         */
/* ------------------------------------------------------------------ */

export type IntegrationState = 'ok' | 'warning' | 'error'

export interface IntegrationRow {
  id: string
  channel: string
  name: string
  state: IntegrationState
  /** Situação em uma linha (ex.: "Conferido há 5 min"). */
  detail: string
}

export interface IntegrationSources {
  meli?: MeliAccount[]
  nuvemshop?: NuvemshopStore[]
  bling?: BlingAccount[]
}

type Connection = Pick<MeliAccount, 'status' | 'disconnectReason'>

/** Desconectada pelo próprio vendedor não é problema: some da lista. */
function visible(c: Connection): boolean {
  return c.status === 'active' || c.disconnectReason !== 'user_request'
}

const DROPPED: Record<NonNullable<Connection['disconnectReason']>, string> = {
  revoked: 'Acesso removido no canal: reconecte',
  token_invalid: 'O canal deixou de aceitar o acesso: reconecte',
  account_closed: 'Desconectada no encerramento da conta',
  user_request: 'Desconectada por você',
}

function droppedDetail(c: Connection): string {
  return DROPPED[c.disconnectReason ?? 'token_invalid']
}

/** "agora", "há 5 min", "há 3 h", "há 2 dias". */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `há ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `há ${hours} h`
  const days = Math.floor(hours / 24)
  return `há ${days} ${days === 1 ? 'dia' : 'dias'}`
}

function st(state: IntegrationState, detail: string): Pick<IntegrationRow, 'state' | 'detail'> {
  return { state, detail }
}

/** Cada conta ligada, com o que está errado primeiro. */
export function integrationRows(s: IntegrationSources, now: Date = new Date()): IntegrationRow[] {
  const rows: IntegrationRow[] = []
  for (const a of (s.meli ?? []).filter(visible)) {
    const checkedAt = a.checks?.ordersCheckedAt
    rows.push({
      id: `meli:${a.mlUserId}`,
      channel: 'Mercado Livre',
      name: a.nickname,
      ...(a.status !== 'active'
        ? st('error', droppedDetail(a))
        : a.checks?.missedFeedsError
          ? st('warning', 'Falha ao recuperar avisos do Mercado Livre')
          : st('ok', checkedAt ? `Pedidos conferidos ${timeAgo(checkedAt, now)}` : 'Conectada')),
    })
  }
  for (const store of (s.nuvemshop ?? []).filter(visible)) {
    rows.push({
      id: `nuvemshop:${store.storeId}`,
      channel: 'Nuvemshop',
      name: store.name,
      ...(store.status !== 'active'
        ? st('error', droppedDetail(store))
        : !store.webhooksRegistered
          ? st('warning', 'Avisos da loja não cadastrados: reconecte')
          : st('ok', 'Conectada')),
    })
  }
  for (const b of (s.bling ?? []).filter(visible)) {
    rows.push({
      id: `bling:${b.companyId}`,
      channel: 'Bling',
      name: b.name,
      ...(b.status !== 'active' ? st('error', droppedDetail(b)) : st('ok', 'Conectada')),
    })
  }
  const order: Record<IntegrationState, number> = { error: 0, warning: 1, ok: 2 }
  return rows.sort((x, y) => order[x.state] - order[y.state])
}
