import { api } from '@/lib/api'

/** Marca do início da mensagem e do assunto no suporte prioritário. */
export const SUPPORT_PRIORITY_TAG = '[Prioritário]'

/** Canal de atendimento da empresa (`GET /company/support`). */
export interface SupportContact {
  /** Código de atendimento da empresa (XXXX-XXXX). */
  code: string
  companyName: string
  planName: string
  /** Plano com suporte prioritário. */
  priority: boolean
  /** Número do WhatsApp com DDI, só dígitos (null: ainda sem número). */
  whatsapp: string | null
  email: string | null
}

export const supportKeys = {
  contact: ['company', 'support'] as const,
}

export const supportApi = {
  contact: (signal?: AbortSignal) => api<SupportContact>('/company/support', { signal }),
}
