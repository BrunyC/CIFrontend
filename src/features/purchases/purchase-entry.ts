import type {
  EntryMatchSource,
  PurchaseCostUpdate,
  PurchaseEntryInput,
  PurchaseEntryPreviewItem,
} from './purchase-entries-api'

/** Mesmo limite do servidor por item. */
export const MAX_ENTRY_QUANTITY = 1_000_000

export const COST_UPDATE_LABELS: Record<PurchaseCostUpdate, string> = {
  average: 'Custo médio (estoque atual + compra)',
  last: 'Custo da última compra',
  none: 'Não mudar o custo',
}

export const COST_UPDATES: PurchaseCostUpdate[] = ['average', 'last', 'none']

export const MATCH_LABELS: Record<EntryMatchSource, string> = {
  link: 'ligado antes',
  barcode: 'pelo código de barras',
  sku: 'pelo SKU',
}

/** Escolha do vendedor para um item da nota. */
export interface EntryChoice {
  position: number
  product: { variantId: string; sku: string; name: string } | null
  /** Texto do campo (unidades do estoque). */
  quantity: string
}

/** Produto reconhecido entra já escolhido (kit e arquivado, não: o servidor recusa). */
export function initialEntryChoices(items: readonly PurchaseEntryPreviewItem[]): EntryChoice[] {
  return items.map((item) => {
    const m = item.match
    const usable = m && m.kind === 'standard' && m.active
    return {
      position: item.position,
      product: usable
        ? {
            variantId: m.variantId,
            sku: m.sku,
            name: m.label ? `${m.productName} (${m.label})` : m.productName,
          }
        : null,
      quantity: item.suggestedQuantity === null ? '' : String(item.suggestedQuantity),
    }
  })
}

function parseQuantity(text: string): number | null {
  const value = text.trim()
  if (!/^\d+$/.test(value)) return null
  const n = Number(value)
  return n >= 1 && n <= MAX_ENTRY_QUANTITY ? n : null
}

/** Erro por item (só quem tem produto escolhido precisa de quantidade). */
export function entryChoiceErrors(choices: readonly EntryChoice[]): Map<number, string> {
  const errors = new Map<number, string>()
  for (const c of choices) {
    if (c.product && parseQuantity(c.quantity) === null) {
      errors.set(c.position, 'Informe quantas unidades entram (número inteiro)')
    }
  }
  return errors
}

export function toEntryInput(
  choices: readonly EntryChoice[],
  costUpdate: PurchaseCostUpdate,
  createPayables: boolean,
): PurchaseEntryInput {
  return {
    items: choices.map((c) => ({
      position: c.position,
      variantId: c.product?.variantId ?? null,
      quantity: c.product ? (parseQuantity(c.quantity) ?? 0) : 0,
    })),
    costUpdate,
    createPayables,
  }
}

/** Custo de uma unidade no estoque (centavos), se a quantidade for válida. */
export function unitCostPreview(itemCost: number, quantity: string): number | null {
  const n = parseQuantity(quantity)
  return n === null ? null : Math.round(itemCost / n)
}

/**
 * Cadastro de produto novo já com os dados do item (nome, código de barras,
 * NCM, CEST, origem e custo). Abre em outra aba: a entrada fica aberta.
 */
export function newProductLink(item: PurchaseEntryPreviewItem): string {
  const params = new URLSearchParams({ nome: item.description, ncm: item.ncm })
  params.set('origem', String(item.origin))
  if (item.gtin) params.set('ean', item.gtin)
  if (item.cest) params.set('cest', item.cest)
  if (item.code) params.set('sku', item.code)
  if (item.suggestedQuantity) {
    params.set('custo', String(Math.round(item.itemCost / item.suggestedQuantity)))
  }
  return `/produtos/novo?${params}`
}
