import { api } from '@/lib/api'
import type { PostalAddress } from '@/features/orders/orders-api'

export type TaxRegime = 'mei' | 'simples_nacional' | 'lucro_presumido' | 'lucro_real'

export const TAX_REGIME_LABELS: Record<TaxRegime, string> = {
  mei: 'MEI',
  simples_nacional: 'Simples Nacional',
  lucro_presumido: 'Lucro Presumido',
  lucro_real: 'Lucro Real',
}

/** Situação do ICMS no Simples Nacional. */
export const CSOSN_LABELS = {
  '101': '101 - Tributada com permissão de crédito',
  '102': '102 - Tributada sem permissão de crédito',
  '103': '103 - Isenção do ICMS para faixa de receita bruta',
  '201': '201 - Com permissão de crédito e com ICMS por substituição',
  '202': '202 - Sem permissão de crédito e com ICMS por substituição',
  '203': '203 - Isenção para faixa de receita e com ICMS por substituição',
  '300': '300 - Imune',
  '400': '400 - Não tributada',
  '500': '500 - ICMS cobrado antes por substituição ou antecipação',
  '900': '900 - Outros',
} as const
export type Csosn = keyof typeof CSOSN_LABELS

/**
 * Regra fiscal: o que vai em toda NF-e de venda (Simples Nacional e MEI).
 * Os códigos padrão servem para a venda comum de mercadoria; confirme com o contador.
 */
export interface FiscalSettings {
  /** Série da NF-e (0 a 999). */
  series: number
  /** Número da próxima nota da série. */
  nextNumber: number
  /** Natureza da operação (até 60 caracteres). */
  operationNature: string
  /** CFOP da venda dentro do estado (começa com 5). */
  cfopInState: string
  /** CFOP da venda para outro estado (começa com 6). */
  cfopOutOfState: string
  csosn: Csosn
  /** Informações complementares impressas na nota. */
  additionalInfo: string | null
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
  /** Regra fiscal da NF-e (vem com o padrão nos campos nunca salvos). */
  fiscal: FiscalSettings
}

/** null apaga o campo; na regra fiscal, campo ausente fica como está. */
export type CompanyInput = Partial<Omit<CompanyProfile, 'id' | 'fiscal'>> & {
  fiscal?: Partial<FiscalSettings>
}

export const companyApi = {
  get: (signal?: AbortSignal) => api<CompanyProfile>('/company', { signal }),
  update: (input: CompanyInput) =>
    api<CompanyProfile>('/company', { method: 'PATCH', body: input }),
}
