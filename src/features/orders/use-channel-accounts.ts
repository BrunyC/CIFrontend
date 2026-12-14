import { useMemo } from 'react'
import { useMeliAccounts } from '@/features/integrations/use-integrations'
import type { OrderChannel } from './orders-api'
import { CHANNEL_LABELS } from './order-status'

/** Valor do filtro da coluna Canal para uma conta do ML (`ml:<user_id>`). */
export const MELI_ACCOUNT_PREFIX = 'ml:'

export interface ChannelAccounts {
  /** Contas do Mercado Livre da empresa (ativas e desconectadas). */
  meli: { id: string; nickname: string }[]
  /** Apelido da conta que vendeu; null em pedido manual ou sem conta. */
  name: (channel: OrderChannel, accountId: string | null | undefined) => string | null
}

/** Contas dos canais, para mostrar e filtrar de qual conta veio cada pedido. */
export function useChannelAccounts(): ChannelAccounts {
  const { data } = useMeliAccounts()
  return useMemo(() => {
    const meli = (data ?? []).map((a) => ({ id: a.mlUserId, nickname: a.nickname }))
    const names = new Map(meli.map((a) => [a.id, a.nickname]))
    return {
      meli,
      name: (channel, accountId) => {
        if (channel !== 'mercadolivre' || !accountId) return null
        // Conta que saiu da empresa: mostra ao menos o código do vendedor.
        return names.get(accountId) ?? `Conta ${accountId}`
      },
    }
  }, [data])
}

/**
 * Opções do filtro da coluna Canal. Com mais de uma conta do ML, cada conta
 * vira uma opção logo abaixo de "Mercado Livre" (que continua valendo todas).
 */
export function channelFilterOptions(accounts: Pick<ChannelAccounts, 'meli'>) {
  return (Object.keys(CHANNEL_LABELS) as OrderChannel[]).flatMap((c) => {
    const option = { value: c as string, label: CHANNEL_LABELS[c] }
    if (c !== 'mercadolivre' || accounts.meli.length < 2) return [option]
    return [
      { ...option, label: `${CHANNEL_LABELS[c]} (todas as contas)` },
      ...accounts.meli.map((a) => ({
        value: MELI_ACCOUNT_PREFIX + a.id,
        label: `${CHANNEL_LABELS[c]} · ${a.nickname}`,
      })),
    ]
  })
}
