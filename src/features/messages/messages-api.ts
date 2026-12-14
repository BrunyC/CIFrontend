import { api } from '@/lib/api'

export type QuestionStatus =
  | 'UNANSWERED'
  | 'ANSWERED'
  | 'CLOSED_UNANSWERED'
  | 'UNDER_REVIEW'
  | 'BANNED'
  | 'DELETED'
  | 'DISABLED'

/** Esperando resposta, respondidas ou todas. */
export type QuestionFilter = 'pending' | 'answered' | 'all'

export interface QuestionAnswer {
  text: string
  status: string
  dateCreated: string | null
}

/** Pergunta de comprador num anúncio do Mercado Livre. */
export interface Question {
  id: string
  mlUserId: string
  questionId: string
  mlItemId: string
  itemTitle: string | null
  itemPermalink: string | null
  itemThumbnail: string | null
  text: string
  status: QuestionStatus
  dateCreated: string
  fromId: string | null
  answer: QuestionAnswer | null
  /** Respondida pela plataforma (e não direto no ML). */
  answeredHere: boolean
}

export interface QuestionsPage {
  items: Question[]
  total: number
  page: number
  pageSize: number
}

export interface QuestionsSummary {
  unanswered: number
}

export interface QuestionsQuery {
  filter?: QuestionFilter
  mlUserId?: string
  page?: number
  pageSize?: number
}

export const messagesApi = {
  questions(query: QuestionsQuery, signal?: AbortSignal) {
    const params = new URLSearchParams()
    if (query.filter) params.set('filter', query.filter)
    if (query.mlUserId) params.set('mlUserId', query.mlUserId)
    if (query.page) params.set('page', String(query.page))
    if (query.pageSize) params.set('pageSize', String(query.pageSize))
    const qs = params.toString()
    return api<QuestionsPage>(`/mercadolivre/questions${qs ? `?${qs}` : ''}`, { signal })
  },
  summary: (signal?: AbortSignal) =>
    api<QuestionsSummary>('/mercadolivre/questions/summary', { signal }),
  sync: () => api<QuestionsSummary>('/mercadolivre/questions/sync', { method: 'POST' }),
  answer: (id: string, text: string) =>
    api<Question>(`/mercadolivre/questions/${encodeURIComponent(id)}/answer`, {
      method: 'POST',
      body: { text },
    }),
}
