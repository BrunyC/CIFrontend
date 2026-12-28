import { api } from '@/lib/api'

/** Bloqueio de exclusão: a limpeza dos 5 anos não apaga o bloqueado. */
export interface RetentionHold {
  id: string
  /** A empresa toda ou uma NF-e (pela chave de acesso). */
  scope: 'company' | 'document'
  document: {
    kind: 'sale' | 'return' | 'purchase_return'
    accessKey: string
    series: number | null
    number: number | null
    label: string
  } | null
  reason: string
  active: boolean
  createdAt: string
  releasedAt: string | null
  /** Como foi resolvido. */
  releaseNote: string | null
}

export type RetentionHoldInput =
  { scope: 'company'; reason: string } | { scope: 'document'; accessKey: string; reason: string }

const base = '/orders/retention-holds'

export const retentionHoldKeys = { all: ['retention-holds'] as const }

export const retentionHoldsApi = {
  list: (signal?: AbortSignal) => api<{ items: RetentionHold[] }>(base, { signal }),
  create: (input: RetentionHoldInput) =>
    api<{ hold: RetentionHold }>(base, { method: 'POST', body: input }),
  release: (id: string, note: string) =>
    api<{ hold: RetentionHold }>(`${base}/${encodeURIComponent(id)}/release`, {
      method: 'POST',
      body: { note },
    }),
}
