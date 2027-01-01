import {
  cleanDocument,
  documentError,
  formatDocument,
  formatZipCode,
  isBrazilState,
} from '@/lib/brazil'
import type { CnpjCompany, OrderDetail, PostalAddress, RecipientInput } from './orders-api'

/** Endereço como está na tela (textos digitados). */
export interface AddressDraft {
  zipCode: string
  street: string
  number: string
  complement: string
  district: string
  city: string
  state: string
  /** Vem da busca pelo CEP; o backend confere pelo nome da cidade. */
  cityCode: string
}

/** Cliente na NF-e: não contribuinte, contribuinte com IE ou isento de IE. */
export type Taxpayer = 'none' | 'contributor' | 'exempt'

export interface RecipientDraft {
  customer: {
    name: string
    phone: string
    email: string
    document: string
    taxpayer: Taxpayer
    /** Só com `contributor`. */
    stateRegistration: string
  }
  shipping: AddressDraft
  /** Nota com endereço diferente do de entrega. */
  billingDifferent: boolean
  billing: AddressDraft
}

export const EMPTY_ADDRESS: AddressDraft = {
  zipCode: '',
  street: '',
  number: '',
  complement: '',
  district: '',
  city: '',
  state: '',
  cityCode: '',
}

export const EMPTY_RECIPIENT: RecipientDraft = {
  customer: {
    name: '',
    phone: '',
    email: '',
    document: '',
    taxpayer: 'none',
    stateRegistration: '',
  },
  shipping: EMPTY_ADDRESS,
  billingDifferent: false,
  billing: EMPTY_ADDRESS,
}

/** Limite dos campos de endereço na NF-e (igual ao backend). */
export const MAX_ADDRESS_FIELD = 60

/** Erros por campo: `customer.name`, `shipping.number`, `billing.zipCode`... */
export type RecipientErrors = Record<string, string>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const isBlank = (address: AddressDraft) => Object.values(address).every((v) => !v.trim())

/**
 * Confere um endereço e devolve o corpo da API: tudo em branco é "sem
 * endereço" (null); preenchido pela metade marca o que falta.
 */
export function buildAddress(
  address: AddressDraft,
  prefix: string,
  errors: RecipientErrors,
): PostalAddress | null {
  if (isBlank(address)) return null
  const text = (v: string) => v.replace(/\s+/g, ' ').trim()
  const zipCode = address.zipCode.replace(/\D/g, '')
  if (zipCode.length !== 8) errors[`${prefix}.zipCode`] = 'CEP com 8 dígitos'
  const required: Array<[keyof AddressDraft, string]> = [
    ['street', 'Informe a rua'],
    ['number', 'Informe o número (ou S/N)'],
    ['district', 'Informe o bairro'],
    ['city', 'Informe a cidade'],
  ]
  for (const [field, message] of required) {
    if (!text(address[field])) errors[`${prefix}.${field}`] = message
  }
  for (const field of ['street', 'number', 'complement', 'district', 'city'] as const) {
    if (text(address[field]).length > MAX_ADDRESS_FIELD) {
      errors[`${prefix}.${field}`] = `Até ${MAX_ADDRESS_FIELD} caracteres`
    }
  }
  const state = address.state.trim().toUpperCase()
  if (!isBrazilState(state)) errors[`${prefix}.state`] = 'Escolha a UF'
  const cityCode = address.cityCode.trim()
  return {
    zipCode,
    street: text(address.street),
    number: text(address.number),
    complement: text(address.complement) || null,
    district: text(address.district),
    city: text(address.city),
    state: state as PostalAddress['state'],
    cityCode: /^\d{7}$/.test(cityCode) ? cityCode : null,
  }
}

/** IE como a API guarda: números, "ISENTO" ou nada (não contribuinte). */
function buildStateRegistration(
  customer: RecipientDraft['customer'],
  errors: RecipientErrors,
): string | null {
  if (customer.taxpayer === 'exempt') return 'ISENTO'
  if (customer.taxpayer !== 'contributor') return null
  const digits = customer.stateRegistration.replace(/[\s./-]/g, '')
  if (!/^\d{2,14}$/.test(digits)) {
    errors['customer.stateRegistration'] = digits
      ? 'Use só os números da inscrição (até 14)'
      : 'Informe a inscrição estadual'
  }
  return digits || null
}

/** Confere cliente e endereços (as mesmas regras do backend). */
export function buildRecipient(draft: RecipientDraft, errors: RecipientErrors): RecipientInput {
  const name = draft.customer.name.trim()
  if (!name) errors['customer.name'] = 'Informe o nome do cliente'
  const email = draft.customer.email.trim()
  if (email && !EMAIL.test(email)) errors['customer.email'] = 'E-mail inválido'
  const docError = documentError(draft.customer.document)
  if (docError) errors['customer.document'] = docError
  const document = cleanDocument(draft.customer.document)
  const phone = draft.customer.phone.trim()
  const stateRegistration = buildStateRegistration(draft.customer, errors)
  if (stateRegistration && !document && !docError) {
    errors['customer.document'] = 'Informe o CPF ou CNPJ junto com a inscrição estadual'
  }

  const shippingAddress = buildAddress(draft.shipping, 'shipping', errors)
  let billingAddress: PostalAddress | null = null
  if (draft.billingDifferent) {
    billingAddress = buildAddress(draft.billing, 'billing', errors)
    if (!billingAddress) errors['billing.zipCode'] = 'Preencha o endereço de faturamento'
  }
  return {
    customer: {
      name,
      ...(phone && { phone }),
      ...(email && { email }),
      ...(document && { document }),
      ...(stateRegistration && { stateRegistration }),
    },
    shippingAddress,
    billingAddress,
  }
}

export function toAddressDraft(address: PostalAddress | null): AddressDraft {
  if (!address) return EMPTY_ADDRESS
  return {
    zipCode: formatZipCode(address.zipCode),
    street: address.street,
    number: address.number,
    complement: address.complement ?? '',
    district: address.district,
    city: address.city,
    state: address.state,
    cityCode: address.cityCode ?? '',
  }
}

function taxpayerDraft(
  stateRegistration: string | null | undefined,
): Pick<RecipientDraft['customer'], 'taxpayer' | 'stateRegistration'> {
  if (!stateRegistration) return { taxpayer: 'none', stateRegistration: '' }
  if (stateRegistration === 'ISENTO') return { taxpayer: 'exempt', stateRegistration: '' }
  return { taxpayer: 'contributor', stateRegistration }
}

/** Rascunho com os dados do pedido (para corrigir). */
export function toRecipientDraft(order: OrderDetail): RecipientDraft {
  return {
    customer: {
      name: order.customer.name,
      phone: order.customer.phone ?? '',
      email: order.customer.email ?? '',
      document: order.customer.document ? formatDocument(order.customer.document) : '',
      ...taxpayerDraft(order.customer.stateRegistration),
    },
    shipping: toAddressDraft(order.shippingAddress),
    billingDifferent: !!order.billingAddress,
    billing: toAddressDraft(order.billingAddress),
  }
}

/** "Avenida Paulista, 1000 - Sala 4" e "Bela Vista - São Paulo/SP - 01310-100". */
export function addressLines(address: PostalAddress): [string, string] {
  const first = [`${address.street}, ${address.number}`, address.complement]
    .filter(Boolean)
    .join(' - ')
  const second = `${address.district} - ${address.city}/${address.state} - ${formatZipCode(address.zipCode)}`
  return [first, second]
}

/**
 * Cliente com os dados do CNPJ (o vendedor pediu a busca): nome e
 * inscrição estadual da Receita; telefone, e-mail e endereço só onde está em
 * branco. Sem IE informada, a escolha de contribuinte fica como está.
 */
export function applyCnpjCompany(draft: RecipientDraft, company: CnpjCompany): RecipientDraft {
  const { customer } = draft
  return {
    ...draft,
    customer: {
      ...customer,
      name: company.legalName,
      document: formatDocument(company.document),
      phone: customer.phone.trim() ? customer.phone : (company.phone ?? ''),
      email: customer.email.trim() ? customer.email : (company.email ?? ''),
      ...(company.stateRegistration
        ? { taxpayer: 'contributor' as const, stateRegistration: company.stateRegistration }
        : {}),
    },
    shipping:
      company.address && isBlank(draft.shipping) ? toAddressDraft(company.address) : draft.shipping,
  }
}
