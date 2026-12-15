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
  /** Certificado digital A1 enviado (null = nenhum). */
  certificate: NfeCertificateSummary | null
}

/** Certificado A1 como a plataforma mostra (o arquivo e a senha nunca voltam). */
export interface NfeCertificateSummary {
  /** Titular (nome comum do certificado). */
  subject: string
  /** CNPJ do titular, só dígitos. */
  document: string
  /** Autoridade certificadora. */
  issuer: string
  notBefore: string
  notAfter: string
  uploadedAt: string
}

/** null apaga o campo; nos padrões da NF-e, campo ausente fica como está. */
export type CompanyInput = Partial<
  Omit<CompanyProfile, 'id' | 'fiscal' | 'nfeLastNumber' | 'certificate'>
> & {
  fiscal?: Partial<FiscalSettings>
}

export const companyApi = {
  get: (signal?: AbortSignal) => api<CompanyProfile>('/company', { signal }),
  update: (input: CompanyInput) =>
    api<CompanyProfile>('/company', { method: 'PATCH', body: input }),

  /** Envia (ou troca) o certificado A1: arquivo em base64 e senha. */
  uploadCertificate: (input: { file: string; password: string }) =>
    api<NfeCertificateSummary>('/company/certificate', { method: 'POST', body: input }),

  removeCertificate: () => api<void>('/company/certificate', { method: 'DELETE' }),

  /** ZIP com todos os dados da conta (planilhas + dados.json). Dono e administradores. */
  exportData: () => api<CompanyDataFile>('/company/data-export'),

  /**
   * Encerra a conta (só o dono): o acesso de todos cai na hora e os dados são
   * apagados em 30 dias, menos os documentos fiscais.
   */
  close: (input: { password: string; companyName: string }) =>
    api<{ deletionScheduledAt: string }>('/company/close', { method: 'POST', body: input }),
}

/** Arquivo devolvido em base64 (a API só fala JSON). */
export interface CompanyDataFile {
  fileName: string
  contentType: string
  base64: string
}
