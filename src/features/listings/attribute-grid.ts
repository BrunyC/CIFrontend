import { centsToInput, parseMoneyInput } from '@/lib/money'
import { formatDecimalInput, parseDecimalInput } from '@/lib/number'
import type { PackageDimensions } from '@/features/catalog/catalog-api'
import type {
  CategoryAttribute,
  CategoryView,
  GridItemInput,
  ListingAttributeValue,
  ListingRow,
} from './listings-api'

/** Alterações de um rascunho ainda não salvas. */
export interface RowEdit {
  /** Versão do rascunho quando foi editado (protege contra edição concorrente). */
  version: number
  values: Record<string, ListingAttributeValue>
  title?: string
  /** Preço como digitado ("179,90"), rascunho sem variações. */
  price?: string
  /** Preço de cada variação como digitado, por id da variação (só as alteradas). */
  variantPrices?: Record<string, string>
}

/** Alterações da grade, por rascunho. */
export type GridEdits = Record<string, RowEdit>

/** Embalagem como digitada (peso em kg com vírgula, medidas em cm). */
export interface PackageDraft {
  weightKg: string
  lengthCm: string
  widthCm: string
  heightCm: string
}

/** Embalagens alteradas, por produto (vários rascunhos podem ser do mesmo produto). */
export type PackageEdits = Record<string, PackageDraft>

/** Pendências fora dos atributos que a grade também resolve, na ordem das colunas. */
export const EXTRA_COLUMNS = ['title', 'price', 'package', 'photos'] as const
export type ExtraColumn = (typeof EXTRA_COLUMNS)[number]

export const EMPTY_VALUE = (id: string): ListingAttributeValue => ({
  id,
  valueId: null,
  valueName: null,
})

export const EMPTY_PACKAGE: PackageDraft = { weightKg: '', lengthCm: '', widthCm: '', heightCm: '' }

export function isEmpty(value: ListingAttributeValue | undefined): boolean {
  return !value || (!value.valueId && !value.valueName?.trim())
}

function sameValue(a: ListingAttributeValue | undefined, b: ListingAttributeValue | undefined) {
  if (isEmpty(a) && isEmpty(b)) return true
  if (isEmpty(a) || isEmpty(b)) return false
  return (
    (a?.valueId ?? null) === (b?.valueId ?? null) &&
    (a?.valueName?.trim() ?? '') === (b?.valueName?.trim() ?? '')
  )
}

/**
 * Colunas de atributo da grade: os obrigatórios da categoria e os opcionais
 * que o vendedor escolheu mostrar, na ordem da categoria.
 */
export function gridColumns(category: CategoryView, extraIds: string[]): CategoryAttribute[] {
  const extra = new Set(extraIds)
  return category.attributes.filter((a) => a.required || extra.has(a.id))
}

/** O rascunho tem esta pendência (código do checklist, ex.: "package"). */
export function needs(row: ListingRow, code: string): boolean {
  return row.readiness?.blockers.some((b) => b.code === code) ?? false
}

/**
 * Colunas extras: uma para cada tipo de pendência (título, preço, embalagem,
 * fotos) que algum rascunho da página tem. Somem quando ninguém mais precisa.
 */
export function pendingColumns(rows: ListingRow[]): ExtraColumn[] {
  return EXTRA_COLUMNS.filter((code) => rows.some((r) => needs(r, code)))
}

/** O atributo vem das variações do produto neste rascunho (não se preenche na grade). */
export function isMapped(row: ListingRow, attributeId: string): boolean {
  return row.variationMapping.some((m) => m.attributeId === attributeId)
}

/** Valor mostrado na célula: o editado, se houver; senão o salvo. */
export function cellValue(
  row: ListingRow,
  edits: GridEdits,
  attributeId: string,
): ListingAttributeValue | undefined {
  const edited = edits[row.id]?.values[attributeId]
  if (edited) return edited
  return row.attributes.find((a) => a.id === attributeId)
}

function emptyEdit(edit: RowEdit): boolean {
  return (
    Object.keys(edit.values).length === 0 &&
    edit.title === undefined &&
    edit.price === undefined &&
    Object.keys(edit.variantPrices ?? {}).length === 0
  )
}

function withRow(edits: GridEdits, row: ListingRow, update: (edit: RowEdit) => RowEdit) {
  const current = edits[row.id] ?? { version: row.version, values: {} }
  const edit = update({ ...current, values: { ...current.values } })
  const next = { ...edits }
  if (emptyEdit(edit)) delete next[row.id]
  else next[row.id] = edit
  return next
}

/** Altera uma célula de atributo. Voltar ao valor salvo desfaz a alteração. */
export function setCell(
  edits: GridEdits,
  row: ListingRow,
  value: ListingAttributeValue,
): GridEdits {
  const saved = row.attributes.find((a) => a.id === value.id)
  return withRow(edits, row, (edit) => {
    if (sameValue(saved, value)) delete edit.values[value.id]
    else edit.values[value.id] = value
    return edit
  })
}

/** Título ou preço como aparece na célula. */
export function fieldValue(row: ListingRow, edits: GridEdits, field: 'title' | 'price'): string {
  const edited = edits[row.id]?.[field]
  if (edited !== undefined) return edited
  return field === 'title' ? row.title : centsToInput(row.price)
}

/** Altera título ou preço. Voltar ao valor salvo desfaz a alteração. */
export function setField(
  edits: GridEdits,
  row: ListingRow,
  field: 'title' | 'price',
  value: string,
): GridEdits {
  const saved = field === 'title' ? row.title : centsToInput(row.price)
  return withRow(edits, row, (edit) => {
    if (value.trim() === saved.trim()) delete edit[field]
    else edit[field] = value
    return edit
  })
}

/**
 * Preenche a coluna de atributo nas linhas da página: só nas vazias ou em
 * todas. Linhas em que o atributo vem das variações ficam de fora.
 */
export function fillColumn(
  edits: GridEdits,
  rows: ListingRow[],
  attributeId: string,
  value: ListingAttributeValue,
  mode: 'empty' | 'all',
): { edits: GridEdits; changed: number } {
  let next = edits
  let changed = 0
  for (const row of rows) {
    if (isMapped(row, attributeId)) continue
    const current = cellValue(row, next, attributeId)
    if (mode === 'empty' && !isEmpty(current)) continue
    if (sameValue(current, value)) continue
    next = setCell(next, row, { ...value, id: attributeId })
    changed++
  }
  return { edits: next, changed }
}

/**
 * Repete uma embalagem ("mesma caixa para todos"): nos produtos sem
 * embalagem ou em todos os da página.
 */
export function fillPackage(
  packages: PackageEdits,
  rows: ListingRow[],
  draft: PackageDraft,
  mode: 'empty' | 'all',
): { packages: PackageEdits; changed: number } {
  const next = { ...packages }
  const products = new Set<string>()
  for (const row of rows) {
    if (products.has(row.productId)) continue
    if (mode === 'empty' && (!needs(row, 'package') || next[row.productId])) continue
    products.add(row.productId)
    next[row.productId] = { ...draft }
  }
  return { packages: next, changed: products.size }
}

export function countEdits(
  edits: GridEdits,
  packages: PackageEdits,
): { total: number; listings: number; products: number } {
  const rows = Object.values(edits)
  const cells = rows.reduce(
    (n, r) =>
      n +
      Object.keys(r.values).length +
      (r.title !== undefined ? 1 : 0) +
      (r.price !== undefined ? 1 : 0) +
      Object.keys(r.variantPrices ?? {}).length,
    0,
  )
  const products = Object.keys(packages).length
  return { total: cells + products, listings: rows.length, products }
}

/**
 * Monta o envio dos rascunhos ao servidor (texto sem espaços sobrando; vazio
 * apaga o atributo). Linhas com valor inválido ficam de fora, com o motivo.
 */
export function toGridItems(edits: GridEdits): {
  items: GridItemInput[]
  errors: Record<string, string>
} {
  const items: GridItemInput[] = []
  const errors: Record<string, string> = {}
  for (const [id, edit] of Object.entries(edits)) {
    const item: GridItemInput = {
      id,
      version: edit.version,
      attributes: Object.values(edit.values).map((v) => ({
        id: v.id,
        valueId: v.valueId,
        valueName: v.valueName?.trim() || null,
      })),
    }
    if (edit.title !== undefined) {
      if (!edit.title.trim()) {
        errors[id] = 'Informe o título do anúncio'
        continue
      }
      item.title = edit.title.trim()
    }
    if (edit.price !== undefined) {
      const price = parseMoneyInput(edit.price)
      if (!price) {
        errors[id] = 'Preço inválido: use o formato 179,90'
        continue
      }
      item.price = price
    }
    const variantPrices = Object.entries(edit.variantPrices ?? {})
    if (variantPrices.length > 0) {
      const parsed = variantPrices.map(([variantId, text]) => ({
        variantId,
        price: parseMoneyInput(text),
      }))
      if (parsed.some((p) => !p.price)) {
        errors[id] = 'Preço de variação inválido: use o formato 179,90'
        continue
      }
      item.variationPrices = parsed.map((p) => ({
        variantId: p.variantId,
        price: p.price as number,
      }))
    }
    items.push(item)
  }
  return { items, errors }
}

/** Valida a embalagem digitada. Devolve a mensagem de erro, se houver. */
export function parsePackage(draft: PackageDraft): PackageDimensions | string {
  const kg = parseDecimalInput(draft.weightKg)
  if (kg == null || kg < 0.001 || kg > 200) return 'Peso inválido: use kg, de 0,001 a 200'
  const sides = [draft.lengthCm, draft.widthCm, draft.heightCm].map((v) => v.trim())
  if (sides.some((v) => !/^\d+$/.test(v) || Number(v) < 1 || Number(v) > 500)) {
    return 'Medidas inválidas: use cm, números inteiros de 1 a 500'
  }
  return {
    weightGrams: Math.round(kg * 1000),
    lengthCm: Number(sides[0]),
    widthCm: Number(sides[1]),
    heightCm: Number(sides[2]),
  }
}

/** "0,3 kg · 20×15×8 cm". */
export function packageSummary(draft: PackageDraft): string {
  const kg = parseDecimalInput(draft.weightKg)
  return `${kg == null ? draft.weightKg : formatDecimalInput(kg)} kg · ${draft.lengthCm}×${draft.widthCm}×${draft.heightCm} cm`
}

/** Pendências que a grade não resolve (categoria, variações, condição...). */
export function otherBlockers(row: ListingRow): string[] {
  const covered = new Set<string>(EXTRA_COLUMNS)
  return (row.readiness?.blockers ?? [])
    .filter((b) => !b.code.startsWith('attribute:') && !covered.has(b.code))
    .map((b) => b.message)
}

export function isClosedList(attribute: CategoryAttribute): boolean {
  return (
    attribute.values.length > 0 &&
    (attribute.valueType === 'list' || attribute.valueType === 'boolean')
  )
}

/** id do <datalist> de sugestões da coluna (um por coluna, não por célula). */
export function suggestionsId(attribute: CategoryAttribute): string {
  return `grid-suggestions-${attribute.id}`
}

/** Preço de uma variação como aparece na célula: o editado, se houver; senão o salvo. */
export function variantPriceValue(row: ListingRow, edits: GridEdits, variantId: string): string {
  const edited = edits[row.id]?.variantPrices?.[variantId]
  if (edited !== undefined) return edited
  return centsToInput(row.variants.find((v) => v.id === variantId)?.price)
}

/**
 * Altera o preço de variações do rascunho (uma ou várias de uma vez). Voltar
 * ao valor salvo desfaz a alteração daquela variação.
 */
export function setVariantPrices(
  edits: GridEdits,
  row: ListingRow,
  prices: Record<string, string>,
): GridEdits {
  return withRow(edits, row, (edit) => {
    const next = { ...edit.variantPrices }
    for (const [variantId, value] of Object.entries(prices)) {
      const saved = centsToInput(row.variants.find((v) => v.id === variantId)?.price)
      if (value.trim() === saved) delete next[variantId]
      else next[variantId] = value
    }
    if (Object.keys(next).length > 0) edit.variantPrices = next
    else delete edit.variantPrices
    return edit
  })
}
