import { centsToInput, formatMoneyRange, parseMoneyInput } from '@/lib/money'
import type {
  CategoryAttribute,
  ListingAttributeValue,
  ListingType,
  ListingView,
  UpdateListingInput,
  VariantPrice,
  VariationPriceInput,
  VariationMapping,
} from './listings-api'

/** Estado editável do rascunho na tela. */
export interface DraftState {
  /** Nome da família no ML. */
  title: string
  categoryId: string | null
  listingType: ListingType
  /** Preço como digitado ("179,90"), anúncio sem variações. */
  price: string
  /** Preço de cada variação como digitado, por id da variação (vazio = sem variações). */
  variantPrices: Record<string, string>
  freeShipping: boolean
  /** Valor de cada atributo por id. */
  attributes: Record<string, ListingAttributeValue>
  /** Atributo do ML escolhido para cada variação do produto. */
  variationMapping: Record<string, string>
}

export function toDraftState(listing: ListingView): DraftState {
  return {
    title: listing.title,
    categoryId: listing.categoryId,
    listingType: listing.listingType,
    price: centsToInput(listing.price),
    variantPrices: Object.fromEntries(listing.variants.map((v) => [v.id, centsToInput(v.price)])),
    freeShipping: listing.freeShipping,
    attributes: Object.fromEntries(listing.attributes.map((a) => [a.id, a])),
    variationMapping: Object.fromEntries(
      listing.variationMapping.map((m) => [m.name, m.attributeId]),
    ),
  }
}

export function toUpdateInput(draft: DraftState, version: number): UpdateListingInput {
  const price = parseMoneyInput(draft.price)
  return {
    version,
    title: draft.title.trim(),
    categoryId: draft.categoryId,
    listingType: draft.listingType,
    price: price === undefined ? null : price,
    ...(Object.keys(draft.variantPrices).length > 0 && {
      variationPrices: toVariationPrices(draft.variantPrices),
    }),
    freeShipping: draft.freeShipping,
    attributes: Object.values(draft.attributes).filter((a) => a.valueId || a.valueName?.trim()),
    variationMapping: Object.entries(draft.variationMapping)
      .filter(([, attributeId]) => attributeId)
      .map(([name, attributeId]): VariationMapping => ({ name, attributeId })),
  }
}

/**
 * Atributos a mostrar no formulário: os ligados a variações saem (o valor vem
 * de cada variação). Separa obrigatórios e opcionais.
 */
export function splitAttributes(
  attributes: CategoryAttribute[],
  variationMapping: Record<string, string>,
): { required: CategoryAttribute[]; optional: CategoryAttribute[] } {
  const mapped = new Set(Object.values(variationMapping).filter(Boolean))
  const visible = attributes.filter((a) => !mapped.has(a.id))
  return {
    required: visible.filter((a) => a.required),
    optional: visible.filter((a) => !a.required),
  }
}

/** "30 cm" -> { number: "30", unit: "cm" }. */
export function splitNumberUnit(
  value: string | null,
  defaultUnit: string,
): { number: string; unit: string } {
  const match = /^(\S+)\s+(\S+)$/.exec(value?.trim() ?? '')
  return match
    ? { number: match[1], unit: match[2] }
    : { number: value?.trim() ?? '', unit: defaultUnit }
}

/** Preços digitados das variações -> corpo da API (vazios e inválidos ficam de fora). */
export function toVariationPrices(prices: Record<string, string>): VariationPriceInput[] {
  return Object.entries(prices).flatMap(([variantId, text]) => {
    const price = parseMoneyInput(text)
    return price ? [{ variantId, price }] : []
  })
}

/** Variações com preço digitado inválido (ex.: "abc"). */
export function invalidVariantPrices(prices: Record<string, string>): string[] {
  return Object.entries(prices)
    .filter(([, text]) => parseMoneyInput(text) === undefined)
    .map(([id]) => id)
}

/** "R$ 49,90" ou "R$ 49,90 – R$ 54,90" (anúncio com variações de preços diferentes). */
export function listingPriceLabel(listing: { price: number | null; variants: VariantPrice[] }) {
  const prices = listing.variants.flatMap((v) => (v.price == null ? [] : [v.price]))
  if (prices.length === 0) return formatMoneyRange(listing.price, listing.price)
  return formatMoneyRange(Math.min(...prices), Math.max(...prices))
}
