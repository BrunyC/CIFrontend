import type { OrderChannel } from './orders-api'
import { FILTER_CHANNELS } from './order-status'
import { MELI_ACCOUNT_PREFIX } from './use-channel-accounts'

/** Valor do seletor para todos os canais. */
export const CHANNEL_ALL = 'todos'

/**
 * Canal e conta lidos do endereço (`?canal=` e, no Mercado Livre, `?conta=<user_id>`).
 * Valor desconhecido é ignorado (mostra todos os canais).
 */
export function channelFromParams(params: URLSearchParams): {
  channel?: OrderChannel
  account?: string
} {
  const raw = params.get('canal') as OrderChannel | null
  const channel = raw && FILTER_CHANNELS.includes(raw) ? raw : undefined
  const rawAccount = params.get('conta')
  const account =
    channel === 'mercadolivre' && rawAccount && /^\d{1,20}$/.test(rawAccount)
      ? rawAccount
      : undefined
  return { channel, account }
}

/** Parâmetros do endereço para o valor escolhido no seletor (null apaga). */
export function channelParamsFor(value: string): { canal: string | null; conta: string | null } {
  if (value.startsWith(MELI_ACCOUNT_PREFIX)) {
    return { canal: 'mercadolivre', conta: value.slice(MELI_ACCOUNT_PREFIX.length) }
  }
  return { canal: value === CHANNEL_ALL ? null : value, conta: null }
}
