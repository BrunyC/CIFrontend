import { cleanDocument, documentError, formatDocument } from '@/lib/brazil'
import {
  buildAddress,
  EMPTY_ADDRESS,
  toAddressDraft,
  type AddressDraft,
  type RecipientErrors,
} from '@/features/orders/recipient'
import {
  CSOSN_LABELS,
  type CompanyInput,
  type CompanyProfile,
  type Csosn,
  type FiscalSettings,
  type TaxRegime,
} from './company-api'

/** Limite da razão social na NF-e (igual ao backend). */
export const MAX_LEGAL_NAME = 60
export const MAX_OPERATION_NATURE = 60
export const MAX_ADDITIONAL_INFO = 2000

/** Regra fiscal como está na tela (números como texto digitado). */
export interface FiscalDraft {
  series: string
  nextNumber: string
  operationNature: string
  cfopInState: string
  cfopOutOfState: string
  csosn: Csosn
  additionalInfo: string
}

/** Padrão para venda comum de mercadoria no Simples (igual ao backend). */
export const DEFAULT_FISCAL: FiscalSettings = {
  series: 1,
  nextNumber: 1,
  operationNature: 'Venda de mercadoria',
  cfopInState: '5102',
  cfopOutOfState: '6102',
  csosn: '102',
  additionalInfo: null,
}

export function toFiscalDraft(fiscal: FiscalSettings): FiscalDraft {
  return {
    series: String(fiscal.series),
    nextNumber: String(fiscal.nextNumber),
    operationNature: fiscal.operationNature,
    cfopInState: fiscal.cfopInState,
    cfopOutOfState: fiscal.cfopOutOfState,
    csosn: fiscal.csosn,
    additionalInfo: fiscal.additionalInfo ?? '',
  }
}

/**
 * Confere a regra fiscal (mesmas regras do backend). Erros em
 * `errors["fiscal.<campo>"]`.
 */
export function buildFiscalInput(draft: FiscalDraft, errors: RecipientErrors): FiscalSettings {
  const integer = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN)
  const series = integer(draft.series)
  if (!(series >= 0 && series <= 999)) errors['fiscal.series'] = 'De 0 a 999'
  const nextNumber = integer(draft.nextNumber)
  if (!(nextNumber >= 1 && nextNumber <= 999_999_999)) {
    errors['fiscal.nextNumber'] = 'De 1 a 999.999.999'
  }
  const operationNature = draft.operationNature.replace(/\s+/g, ' ').trim()
  if (!operationNature) errors['fiscal.operationNature'] = 'Informe a natureza da operação'
  else if (operationNature.length > MAX_OPERATION_NATURE) {
    errors['fiscal.operationNature'] = `Até ${MAX_OPERATION_NATURE} caracteres`
  }
  const cfop = (text: string, first: string, field: string) => {
    const digits = text.replace(/\D/g, '')
    if (!/^\d{4}$/.test(digits) || digits[0] !== first) {
      errors[field] = `4 dígitos começando com ${first}`
    }
    return digits
  }
  const cfopInState = cfop(draft.cfopInState, '5', 'fiscal.cfopInState')
  const cfopOutOfState = cfop(draft.cfopOutOfState, '6', 'fiscal.cfopOutOfState')
  const csosn = draft.csosn in CSOSN_LABELS ? draft.csosn : DEFAULT_FISCAL.csosn
  const additionalInfo = draft.additionalInfo.trim()
  if (additionalInfo.length > MAX_ADDITIONAL_INFO) {
    errors['fiscal.additionalInfo'] = `Até ${MAX_ADDITIONAL_INFO} caracteres`
  }
  return {
    series,
    nextNumber,
    operationNature,
    cfopInState,
    cfopOutOfState,
    csosn,
    additionalInfo: additionalInfo || null,
  }
}

/** Formulário como está na tela (textos digitados). */
export interface CompanyDraft {
  name: string
  legalName: string
  document: string
  stateRegistration: string
  taxRegime: TaxRegime | ''
  phone: string
  email: string
  address: AddressDraft
  fiscal: FiscalDraft
}

export const EMPTY_COMPANY: CompanyDraft = {
  name: '',
  legalName: '',
  document: '',
  stateRegistration: '',
  taxRegime: '',
  phone: '',
  email: '',
  address: EMPTY_ADDRESS,
  fiscal: toFiscalDraft(DEFAULT_FISCAL),
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** 11987654321 → (11) 98765-4321; 1134567890 → (11) 3456-7890. */
export function formatPhone(text: string): string {
  const digits = text.replace(/\D/g, '')
  if (digits.length === 11) return digits.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3')
  if (digits.length === 10) return digits.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3')
  return text
}

export function toCompanyDraft(company: CompanyProfile): CompanyDraft {
  return {
    name: company.name,
    legalName: company.legalName ?? '',
    document: company.document ? formatDocument(company.document) : '',
    stateRegistration: company.stateRegistration ?? '',
    taxRegime: company.taxRegime ?? '',
    phone: company.phone ? formatPhone(company.phone) : '',
    email: company.email ?? '',
    address: toAddressDraft(company.address),
    fiscal: toFiscalDraft(company.fiscal),
  }
}

/**
 * Confere o formulário (as mesmas regras do backend) e monta o corpo da
 * API. Campo vazio vai como null (apaga). Erros por campo em `errors`.
 */
export function buildCompanyInput(draft: CompanyDraft, errors: RecipientErrors): CompanyInput {
  const text = (v: string) => v.replace(/\s+/g, ' ').trim()
  const name = text(draft.name)
  if (name.length < 2) errors.name = 'Informe o nome da loja'
  const legalName = text(draft.legalName)
  if (legalName.length > MAX_LEGAL_NAME) {
    errors.legalName = `Até ${MAX_LEGAL_NAME} caracteres (limite da nota fiscal)`
  }
  const docError = documentError(draft.document)
  if (docError) errors.document = docError
  const stateRegistration = text(draft.stateRegistration).toUpperCase()
  if (
    stateRegistration &&
    stateRegistration !== 'ISENTO' &&
    !/^\d{2,14}$/.test(stateRegistration.replace(/[\s./-]/g, ''))
  ) {
    errors.stateRegistration = 'Só os números (até 14) ou ISENTO'
  }
  const phone = draft.phone.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')
  if (phone && !/^[1-9]{2}\d{8,9}$/.test(phone)) errors.phone = 'Informe o DDD e o número'
  const email = text(draft.email).toLowerCase()
  if (email && !EMAIL.test(email)) errors.email = 'E-mail inválido'
  const address = buildAddress(draft.address, 'address', errors)
  const fiscal = buildFiscalInput(draft.fiscal, errors)

  return {
    name,
    legalName: legalName || null,
    document: cleanDocument(draft.document) || null,
    stateRegistration: stateRegistration || null,
    taxRegime: draft.taxRegime || null,
    phone: phone || null,
    email: email || null,
    address,
    fiscal,
  }
}
