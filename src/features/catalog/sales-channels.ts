/** Onde o produto novo vai logo depois de cadastrado. */
export interface SalesChannelsSelection {
  /** Cria o rascunho do anúncio no Mercado Livre (e abre ele). */
  meli: boolean
  /** Lojas da Nuvemshop em que o produto é publicado. */
  nuvemshopStoreIds: string[]
}

export const NO_SALES_CHANNELS: SalesChannelsSelection = { meli: false, nuvemshopStoreIds: [] }

/** Algum canal marcado. */
export function announcesSomewhere(channels: SalesChannelsSelection): boolean {
  return channels.meli || channels.nuvemshopStoreIds.length > 0
}

/** Texto do botão do produto novo: avisa quando também vai anunciar. */
export function submitLabel(channels: SalesChannelsSelection): string {
  return announcesSomewhere(channels) ? 'Cadastrar e anunciar' : 'Cadastrar'
}

/** Marca ou desmarca uma loja da Nuvemshop. */
export function toggleNuvemshopStore(
  channels: SalesChannelsSelection,
  storeId: string,
  checked: boolean,
): SalesChannelsSelection {
  const others = channels.nuvemshopStoreIds.filter((id) => id !== storeId)
  return { ...channels, nuvemshopStoreIds: checked ? [...others, storeId] : others }
}
