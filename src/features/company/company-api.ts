import { api } from '@/lib/api'
import type { PostalAddress } from '@/features/orders/orders-api'

export type TaxRegime = 'mei' | 'simples_nacional' | 'lucro_presumido' | 'lucro_real'

export const TAX_REGIME_LABELS: Record<TaxRegime, string> = {
  mei: 'MEI',
  simples_nacional: 'Simples Nacional',
  lucro_presumido: 'Lucro Presumido',
  lucro_real: 'Lucro Real',
}

/** Dados da empresa (nome da loja e dados cadastrais da nota fiscal). */
export interface CompanyProfile {
  id: string
  name: string
  legalName: string | null
  /** CPF ou CNPJ sem pontuação. */
  document: string | null
  /** Só dígitos ou "ISENTO". */
  stateRegistration: string | null
  taxRegime: TaxRegime | null
  /** Só dígitos, com DDD. */
  phone: string | null
  email: string | null
  address: PostalAddress | null
}

/** null apaga o campo. */
export type CompanyInput = Partial<Omit<CompanyProfile, 'id'>>

export const companyApi = {
  get: (signal?: AbortSignal) => api<CompanyProfile>('/company', { signal }),
  update: (input: CompanyInput) =>
    api<CompanyProfile>('/company', { method: 'PATCH', body: input }),
}
