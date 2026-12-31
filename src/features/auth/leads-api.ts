import { api } from '@/lib/api'

export interface LeadInput {
  name: string
  email: string
  phone?: string
  company?: string
  message?: string
  /** Armadilha para robôs (campo escondido): pessoas deixam vazio. */
  website?: string
}

export const leadsApi = {
  create: (input: LeadInput) => api<void>('/leads', { method: 'POST', body: input, auth: false }),
}
