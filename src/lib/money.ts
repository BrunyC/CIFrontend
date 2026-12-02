/**
 * Valores monetários trafegam em centavos (inteiros). Aqui ficam as
 * conversões entre centavos e o que o usuário vê/digita ("R$ 1.234,56").
 */

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** 123456 -> "R$ 1.234,56". `null` vira "—". */
export function formatMoney(cents: number | null | undefined): string {
  return cents == null ? '—' : currency.format(cents / 100)
}

/** Faixa de preços: "R$ 49,90" ou "R$ 49,90 – R$ 54,90". */
export function formatMoneyRange(min: number | null, max: number | null): string {
  if (min == null) return '—'
  return min === max || max == null ? formatMoney(min) : `${formatMoney(min)} – ${formatMoney(max)}`
}

/** Centavos para o valor inicial de um campo: 1250 -> "12,50". */
export function centsToInput(cents: number | null | undefined): string {
  return cents == null ? '' : (cents / 100).toFixed(2).replace('.', ',')
}

/**
 * Texto digitado para centavos. Aceita "12", "12,5", "1.234,56", "1234.56"
 * e "R$ 12,50". Vazio -> null. Inválido -> undefined.
 */
export function parseMoneyInput(value: string): number | null | undefined {
  const text = value.trim().replace(/^R\$\s*/i, '')
  if (!text) return null

  // Com vírgula: ponto é separador de milhar. Sem vírgula: ponto é decimal.
  const normalized = text.includes(',')
    ? text.replace(/\./g, '').replace(',', '.')
    : /^\d{1,3}(\.\d{3})+$/.test(text)
      ? text.replace(/\./g, '')
      : text
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return undefined

  const cents = Math.round(Number(normalized) * 100)
  return Number.isSafeInteger(cents) ? cents : undefined
}
