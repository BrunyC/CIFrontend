import { api } from '@/lib/api'
import type { PostalAddress } from '@/features/orders/orders-api'
import type { FiscalSettings } from '@/features/fiscal/nfe-settings'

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
  /** Padrões da NF-e (editados na tela Nota fiscal; vêm com o padrão nos campos nunca salvos). */
  fiscal: FiscalSettings
  /** Último número de NF-e já reservado na série atual (null = nenhum): o próximo não pode voltar para ele. */
  nfeLastNumber: number | null
}

/** null apaga o campo; nos padrões da NF-e, campo ausente fica como está. */
export type CompanyInput = Partial<Omit<CompanyProfile, 'id' | 'fiscal'>> & {
  fiscal?: Partial<FiscalSettings>
}

export const companyApi = {
  get: (signal?: AbortSignal) => api<CompanyProfile>('/company', { signal }),
  update: (input: CompanyInput) =>
    api<CompanyProfile>('/company', { method: 'PATCH', body: input }),
}
