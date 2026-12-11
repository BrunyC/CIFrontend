import type {
  ListingAttributeValue,
  MeasureType,
  SizeChartRef,
  SizeGridField,
  SizeGridSpec,
  VariationMapping,
} from './listings-api'

/** Colunas da linha para o tipo de medida escolhido (as demais são de outro tipo). */
export function rowFieldsFor(spec: SizeGridSpec, measureType: MeasureType | null): SizeGridField[] {
  return spec.rowFields.filter(
    (f) => !f.measureType || !measureType || f.measureType === measureType,
  )
}

/** "Contorno do peito (de)", "Contorno do peito (até)". */
export function fieldLabel(field: SizeGridField): string {
  if (field.range === 'from') return `${field.label} (de)`
  if (field.range === 'to') return `${field.label} (até)`
  return field.label
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
}

/** Mesma regra do servidor: "38 BR" = "38", "gg" = "GG". */
export function sizeKey(value: string): string {
  const text = normalize(value).replace(/\s+/g, '')
  const number = /^(\d+(?:[.,]\d+)?)[a-z"]*$/.exec(text)
  return number ? number[1].replace(',', '.') : text
}

interface VariantLike {
  status?: string
  attributes: Array<{ name: string; value: string }>
}

/**
 * Tamanhos do anúncio, na ordem das variações e sem repetir: o valor da
 * variação ligada à coluna de tamanho ou, sem ela, o atributo do anúncio.
 */
export function listingSizes(
  listing: { attributes: ListingAttributeValue[]; variationMapping: VariationMapping[] },
  variants: VariantLike[],
  mainAttributeId: string,
): string[] {
  const mapping = listing.variationMapping.find((m) => m.attributeId === mainAttributeId)
  const values = mapping
    ? variants
        .filter((v) => (v.status ?? 'active') === 'active')
        .map((v) => v.attributes.find((a) => a.name === mapping.name)?.value ?? '')
    : [listing.attributes.find((a) => a.id === mainAttributeId)?.valueName ?? '']
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of values) {
    const size = raw.trim()
    if (!size || seen.has(sizeKey(size))) continue
    seen.add(sizeKey(size))
    result.push(size)
  }
  return result
}

/** Tamanhos do anúncio que não têm linha na tabela. */
export function sizesOutside(chart: Pick<SizeChartRef, 'rows'>, sizes: string[]): string[] {
  const known = new Set(chart.rows.map((r) => sizeKey(r.size)))
  return sizes.filter((s) => !known.has(sizeKey(s)))
}

export type ChartRowDraft = Record<string, string>

/**
 * Uma linha por tamanho do anúncio, já com o tamanho e as listas cujo valor
 * tem o mesmo nome (ex.: Equivalências "M" para o tamanho M).
 */
export function initialRows(
  sizes: string[],
  fields: SizeGridField[],
  mainAttributeId: string,
): ChartRowDraft[] {
  const list = sizes.length > 0 ? sizes : ['']
  return list.map((size) => {
    const row: ChartRowDraft = { [mainAttributeId]: size }
    if (!size) return row
    for (const field of fields) {
      if (field.kind !== 'list' || field.id === mainAttributeId) continue
      const match = field.values.find((v) => normalize(v.name) === normalize(size))
      if (match) row[field.id] = match.id
    }
    return row
  })
}

/** Só os campos preenchidos, para enviar ao servidor. */
export function cleanRow(row: ChartRowDraft): ChartRowDraft {
  return Object.fromEntries(
    Object.entries(row)
      .map(([k, v]) => [k, v.trim()] as const)
      .filter(([, v]) => v !== ''),
  )
}
