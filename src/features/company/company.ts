import { cleanDocument, documentError, formatDocument } from '@/lib/brazil'
import {
  buildAddress,
  EMPTY_ADDRESS,
  toAddressDraft,
  type AddressDraft,
  type RecipientErrors,
} from '@/features/orders/recipient'
import type { CnpjCompany } from '@/features/orders/orders-api'
import type { CompanyInput, CompanyProfile, DataExport, TaxRegime } from './company-api'

/** Limite da razão social na NF-e (igual ao backend). */
export const MAX_LEGAL_NAME = 60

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
  }
}

const blankAddress = (address: AddressDraft) => Object.values(address).every((v) => !v.trim())

/**
 * Formulário com os dados do CNPJ (o vendedor pediu a busca): razão social,
 * inscrição estadual e regime da Receita quando ela informa; nome da loja,
 * telefone, e-mail e endereço só onde está em branco.
 */
export function applyCnpjToCompany(draft: CompanyDraft, company: CnpjCompany): CompanyDraft {
  return {
    ...draft,
    name: draft.name.trim() ? draft.name : (company.tradeName ?? company.legalName),
    legalName: company.legalName.slice(0, MAX_LEGAL_NAME),
    document: formatDocument(company.document),
    stateRegistration: company.stateRegistration ?? draft.stateRegistration,
    taxRegime: company.taxRegime ?? draft.taxRegime,
    phone: draft.phone.trim() ? draft.phone : formatPhone(company.phone ?? ''),
    email: draft.email.trim() ? draft.email : (company.email ?? ''),
    address:
      company.address && blankAddress(draft.address)
        ? toAddressDraft(company.address)
        : draft.address,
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

  return {
    name,
    legalName: legalName || null,
    document: cleanDocument(draft.document) || null,
    stateRegistration: stateRegistration || null,
    taxRegime: draft.taxRegime || null,
    phone: phone || null,
    email: email || null,
    address,
  }
}

const normalizeName = (value: string) =>
  value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')

/**
 * Confirmação do encerramento: o nome da loja digitado, sem diferença de
 * maiúsculas e de espaços repetidos (a mesma regra do servidor).
 */
export function confirmsCompanyName(typed: string, companyName: string): boolean {
  const expected = normalizeName(companyName)
  return expected.length > 0 && normalizeName(typed) === expected
}

/** Data da exclusão como a tela mostra (dd/mm/aaaa, horário de Brasília). */
export function deletionDateLabel(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(iso))
}

/** Na fila ou sendo gerada: a tela acompanha até terminar. */
export function isExportActive(job: Pick<DataExport, 'status'> | undefined): boolean {
  return job?.status === 'queued' || job?.status === 'running'
}

const WHEN_DATE = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' })
const WHEN_TIME = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  hour: '2-digit',
  minute: '2-digit',
})

/** `15/12/2026 às 14:30` (horário de Brasília). */
export function whenLabel(iso: string): string {
  const date = new Date(iso)
  return `${WHEN_DATE.format(date)} às ${WHEN_TIME.format(date)}`
}

/** Tamanho do arquivo ("850 KB", "12,4 MB"). */
export function exportSizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}
