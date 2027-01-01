import { CSOSN_LABELS, type Csosn } from '@/features/catalog/product-form'

/**
 * Padrão fiscal dos produtos: vale para o produto que deixou o grupo em branco
 * (CFOPs e CSOSN; CST e cClassTrib do IBS/CBS). Igual ao backend.
 */
export interface ProductFiscalDefaults {
  cfopInState: string
  cfopOutOfState: string
  csosn: Csosn
  ibsCbsCst: string
  ibsCbsClassTrib: string
}

/**
 * Padrões da nota da empresa: numeração, o que vale para a nota inteira
 * (natureza da operação e informações complementares) e o padrão fiscal dos
 * produtos.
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
  productDefaults: ProductFiscalDefaults
}

export const MAX_OPERATION_NATURE = 60
export const MAX_ADDITIONAL_INFO = 2000

/** Padrão (igual ao backend). */
export const DEFAULT_FISCAL: FiscalSettings = {
  series: 1,
  nextNumber: 1,
  operationNature: 'Venda de mercadoria',
  additionalInfo: null,
  productDefaults: {
    cfopInState: '5102',
    cfopOutOfState: '6102',
    csosn: '102',
    ibsCbsCst: '000',
    ibsCbsClassTrib: '000001',
  },
}

/** Padrões como estão na tela (números como texto digitado). */
export interface FiscalDraft {
  series: string
  nextNumber: string
  operationNature: string
  additionalInfo: string
  cfopInState: string
  cfopOutOfState: string
  csosn: Csosn
  ibsCbsCst: string
  ibsCbsClassTrib: string
}

export type FiscalErrors = Partial<Record<keyof FiscalDraft, string>>

export function toFiscalDraft(fiscal: FiscalSettings): FiscalDraft {
  return {
    series: String(fiscal.series),
    nextNumber: String(fiscal.nextNumber),
    operationNature: fiscal.operationNature,
    additionalInfo: fiscal.additionalInfo ?? '',
    ...fiscal.productDefaults,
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
  return {
    series,
    nextNumber,
    operationNature,
    additionalInfo: additionalInfo || null,
    productDefaults: buildProductDefaults(draft, errors),
  }
}

const digits = (text: string) => text.replace(/\D/g, '')

function buildProductDefaults(draft: FiscalDraft, errors: FiscalErrors): ProductFiscalDefaults {
  const cfopInState = digits(draft.cfopInState)
  if (!/^5\d{3}$/.test(cfopInState)) errors.cfopInState = '4 dígitos começando com 5'
  const cfopOutOfState = digits(draft.cfopOutOfState)
  if (!/^6\d{3}$/.test(cfopOutOfState)) errors.cfopOutOfState = '4 dígitos começando com 6'
  if (!(draft.csosn in CSOSN_LABELS)) errors.csosn = 'Escolha o CSOSN'
  const ibsCbsCst = digits(draft.ibsCbsCst)
  if (!/^\d{3}$/.test(ibsCbsCst)) errors.ibsCbsCst = 'Use os 3 dígitos. Ex.: 000'
  const ibsCbsClassTrib = digits(draft.ibsCbsClassTrib)
  if (!/^\d{6}$/.test(ibsCbsClassTrib)) {
    errors.ibsCbsClassTrib = 'Use os 6 dígitos. Ex.: 000001'
  } else if (!errors.ibsCbsCst && !ibsCbsClassTrib.startsWith(ibsCbsCst)) {
    errors.ibsCbsClassTrib = 'Começa pelo CST do IBS/CBS'
  }
  return { cfopInState, cfopOutOfState, csosn: draft.csosn, ibsCbsCst, ibsCbsClassTrib }
}
