/** Canais de venda (marketplaces e loja própria) em que a empresa anuncia e vende. */
export type SalesChannel = 'mercadolivre' | 'nuvemshop' | 'shopee'

export interface SalesChannelInfo {
  id: SalesChannel
  label: string
  /** Já integrado; os demais aparecem como "em breve". */
  available: boolean
  /** Cor da marca do canal (ponto do selo). */
  colorClass: string
}

export const SALES_CHANNELS: Record<SalesChannel, SalesChannelInfo> = {
  mercadolivre: {
    id: 'mercadolivre',
    label: 'Mercado Livre',
    available: true,
    colorClass: 'bg-[#FFE600] ring-1 ring-[#2D3277]/40',
  },
  nuvemshop: {
    id: 'nuvemshop',
    label: 'Nuvemshop',
    available: true,
    colorClass: 'bg-[#2C3357]',
  },
  shopee: {
    id: 'shopee',
    label: 'Shopee',
    available: false,
    colorClass: 'bg-[#EE4D2D]',
  },
}

/** Ordem em que os canais aparecem nos filtros. */
export const SALES_CHANNEL_ORDER: SalesChannel[] = ['mercadolivre', 'nuvemshop', 'shopee']

export function isSalesChannel(value: string | null | undefined): value is SalesChannel {
  return !!value && value in SALES_CHANNELS
}
