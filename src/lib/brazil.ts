/** Siglas das 27 unidades da federação. */
export const BRAZIL_STATES = [
  'AC',
  'AL',
  'AM',
  'AP',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MG',
  'MS',
  'MT',
  'PA',
  'PB',
  'PE',
  'PI',
  'PR',
  'RJ',
  'RN',
  'RO',
  'RR',
  'RS',
  'SC',
  'SE',
  'SP',
  'TO',
] as const

export type BrazilState = (typeof BRAZIL_STATES)[number]

export function isBrazilState(value: string): value is BrazilState {
  return (BRAZIL_STATES as readonly string[]).includes(value)
}

/** CPF/CNPJ sem pontuação e em maiúsculas (o CNPJ pode ter letras). */
export function cleanDocument(text: string): string {
  return text.replace(/[\s./-]/g, '').toUpperCase()
}

export function isValidCpf(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false
  const digit = (length: number) => {
    let sum = 0
    for (let i = 0; i < length; i++) sum += Number(cpf[i]) * (length + 1 - i)
    const rest = (sum * 10) % 11
    return rest === 10 ? 0 : rest
  }
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10])
}

/** CNPJ numérico ou alfanumérico (desde julho de 2026). */
export function isValidCnpj(cnpj: string): boolean {
  if (!/^[A-Z0-9]{12}\d{2}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false
  const digit = (length: number) => {
    let sum = 0
    for (let i = 0; i < length; i++) {
      sum += (cnpj.charCodeAt(i) - 48) * (((length - 1 - i) % 8) + 2)
    }
    const rest = sum % 11
    return rest < 2 ? 0 : 11 - rest
  }
  return digit(12) === Number(cnpj[12]) && digit(13) === Number(cnpj[13])
}

/** Mensagem de erro do CPF/CNPJ digitado; null se vazio ou válido. */
export function documentError(text: string): string | null {
  const doc = cleanDocument(text)
  if (!doc) return null
  if (/^\d{11}$/.test(doc)) return isValidCpf(doc) ? null : 'CPF inválido: confira os dígitos'
  if (/^[A-Z0-9]{12}\d{2}$/.test(doc)) {
    return isValidCnpj(doc) ? null : 'CNPJ inválido: confira os dígitos'
  }
  return 'Use os 11 dígitos do CPF ou os 14 caracteres do CNPJ'
}

/** 52998224725 → 529.982.247-25; 12ABC34501DE35 → 12.ABC.345/01DE-35. */
export function formatDocument(doc: string): string {
  if (/^\d{11}$/.test(doc)) return doc.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
  if (/^[A-Z0-9]{14}$/.test(doc)) {
    return doc.replace(/(.{2})(.{3})(.{3})(.{4})(.{2})/, '$1.$2.$3/$4-$5')
  }
  return doc
}

export function documentKind(doc: string): 'CPF' | 'CNPJ' {
  return doc.length === 11 ? 'CPF' : 'CNPJ'
}

/** 01310100 → 01310-100 (outros textos ficam como estão). */
export function formatZipCode(text: string): string {
  const digits = text.replace(/\D/g, '')
  return digits.length === 8 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : text
}
