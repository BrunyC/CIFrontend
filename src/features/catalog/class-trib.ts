import type { ClassTribOption } from './catalog-api'

/** Minúsculo e sem acentos, para comparar a busca com a tabela. */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/**
 * Classificações com todas as palavras digitadas (sem diferenciar acentos)
 * no código, na descrição ou no tratamento. Número sozinho é o começo do
 * código (ex.: "200" = CST 200).
 */
export function filterClassTribs(options: ClassTribOption[], query: string): ClassTribOption[] {
  const text = normalize(query).trim()
  if (!text) return options
  if (/^\d+$/.test(text)) return options.filter((o) => o.code.startsWith(text))
  const terms = text.split(/\s+/)
  return options.filter((o) => {
    const haystack = normalize(`${o.code} ${o.description} ${o.treatment}`)
    return terms.every((term) => haystack.includes(term))
  })
}

/** Por CST, na ordem da tabela. */
export function groupClassTribs(options: ClassTribOption[]): Array<[string, ClassTribOption[]]> {
  const groups = new Map<string, ClassTribOption[]>()
  for (const option of options) {
    groups.set(option.cst, [...(groups.get(option.cst) ?? []), option])
  }
  return [...groups]
}
