/**
 * Número digitado no formato brasileiro: "0,45", "1.250,5", "12".
 * Vazio -> null. Inválido -> undefined.
 */
export function parseDecimalInput(value: string): number | null | undefined {
  const text = value.trim()
  if (!text) return null
  const normalized = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text
  if (!/^\d+(\.\d+)?$/.test(normalized)) return undefined
  return Number(normalized)
}

/** 0.45 -> "0,45"; 2 -> "2". Sem zeros à direita. */
export function formatDecimalInput(value: number | null | undefined, maxDecimals = 3): string {
  if (value == null) return ''
  return String(Number(value.toFixed(maxDecimals))).replace('.', ',')
}
