import { centsToInput, parseMoneyInput } from '@/lib/money'
import type {
  CategoryAttribute,
  ListingAttributeValue,
  ListingType,
  ListingView,
  UpdateListingInput,
  VariationMapping,
} from './listings-api'

/** Estado editável do rascunho na tela. */
export interface DraftState {
  title: string
  categoryId: string | null
  listingType: ListingType
  /** Preço como digitado ("179,90"). */
  price: string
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
