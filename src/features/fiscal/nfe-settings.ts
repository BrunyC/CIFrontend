/**
 * Padrões da nota da empresa: numeração e o que vale para a nota inteira
 * (natureza da operação e informações complementares). CFOP e CSOSN são de
 * cada produto (Dados fiscais do produto).
 */
export interface FiscalSettings {
  /** Série da NF-e (0 a 999). */
  series: number
  /** Número da próxima nota da série. */
  nextNumber: number
  /** Natureza da operação (até 60 caracteres). */
  operationNature: string
  /** Informações complementares impressas na nota. */
  additionalInfo: string | null
}

export const MAX_OPERATION_NATURE = 60
export const MAX_ADDITIONAL_INFO = 2000

/** Padrão (igual ao backend). */
export const DEFAULT_FISCAL: FiscalSettings = {
  series: 1,
  nextNumber: 1,
  operationNature: 'Venda de mercadoria',
  additionalInfo: null,
}

/** Padrões como estão na tela (números como texto digitado). */
export interface FiscalDraft {
  series: string
  nextNumber: string
  operationNature: string
  additionalInfo: string
}

export type FiscalErrors = Partial<Record<keyof FiscalDraft, string>>

export function toFiscalDraft(fiscal: FiscalSettings): FiscalDraft {
  return {
    series: String(fiscal.series),
    nextNumber: String(fiscal.nextNumber),
    operationNature: fiscal.operationNature,
    additionalInfo: fiscal.additionalInfo ?? '',
  }
}

/** Confere os padrões (mesmas regras do backend). Erros por campo em `errors`. */
export function buildFiscalInput(draft: FiscalDraft, errors: FiscalErrors): FiscalSettings {
  const integer = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN)
  const series = integer(draft.series)
  if (!(series >= 0 && series <= 999)) errors.series = 'De 0 a 999'
  const nextNumber = integer(draft.nextNumber)
  if (!(nextNumber >= 1 && nextNumber <= 999_999_999)) {
    errors.nextNumber = 'De 1 a 999.999.999'
  }
  const operationNature = draft.operationNature.replace(/\s+/g, ' ').trim()
  if (!operationNature) errors.operationNature = 'Informe a natureza da operação'
  else if (operationNature.length > MAX_OPERATION_NATURE) {
    errors.operationNature = `Até ${MAX_OPERATION_NATURE} caracteres`
  }
  const additionalInfo = draft.additionalInfo.trim()
  if (additionalInfo.length > MAX_ADDITIONAL_INFO) {
    errors.additionalInfo = `Até ${MAX_ADDITIONAL_INFO} caracteres`
  }
  return { series, nextNumber, operationNature, additionalInfo: additionalInfo || null }
}
