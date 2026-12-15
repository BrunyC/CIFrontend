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

export interface ConversationAttachment {
  filename: string
  originalFilename: string | null
  type: string | null
  size: number | null
}

export interface ConversationMessage {
  messageId: string
  /** Enviada pelo vendedor; as demais vêm do comprador (pelo agente do ML). */
  fromSeller: boolean
  text: string
  /** available, pending_review, moderated, rejected... */
  status: string
  moderationStatus: string | null
  moderationReason: string | null
  createdAt: string
  readAt: string | null
  attachments: ConversationAttachment[]
}

/** Conversa pós-venda de uma venda do ML (pack ou pedido). */
export interface ConversationSummary {
  id: string
  mlUserId: string
  /** Carrinho (pack) ou pedido no ML. */
  packId: string
  status: string
  /** Motivo do bloqueio; null com a conversa aberta. */
  blockedReason: string | null
  unread: number
  lastMessageAt: string | null
  lastMessageFromSeller: boolean
  lastMessageText: string
}

export interface Conversation extends ConversationSummary {
  claimId: string | null
  sellerMaxLength: number
  messages: ConversationMessage[]
}

export interface ConversationsPage {
  items: ConversationSummary[]
  total: number
  page: number
  pageSize: number
}

export type ConversationFilter = 'unread' | 'all'

export interface ConversationsQuery {
  filter?: ConversationFilter
  mlUserId?: string
  page?: number
  pageSize?: number
}

export interface AttachmentFile {
  filename: string
  contentType: string
  base64: string
}

function queryString(query: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export type ContactOptionId =
  'REQUEST_BILLING_INFO' | 'SEND_INVOICE_LINK' | 'REQUEST_VARIANTS' | 'DELIVERY_PROMISE' | 'OTHER'

/** Motivo que o ML oferece para o vendedor iniciar a conversa. */
export interface ContactOption {
  id: ContactOptionId
  label: string
  /** Mensagem pronta do ML (o vendedor não edita). */
  template: boolean
  templateId: string | null
  templateText: string | null
  /** Limite do texto do vendedor; null quando a opção não leva texto. */
  charLimit: number | null
  capAvailable: number | null
  available: boolean
}

export interface ContactView {
  packId: string
  /** Conversa já existente nesta venda (responder por ela). */
  conversationId: string | null
  options: ContactOption[]
  /** Venda de exceção: aceita mensagem livre. */
  direct: boolean
  directMaxLength: number
  problem: string | null
}

export interface StartConversationInput {
  mlUserId: string
  orderId: string
  optionId?: ContactOptionId
  text?: string
}

export type ClaimFilter = 'open' | 'closed' | 'all'

export interface ClaimsQuery {
  filter?: ClaimFilter
  mlUserId?: string
  page?: number
  pageSize?: number
}

/** Ação que o ML oferece ao vendedor na reclamação (com prazo). */
export interface ClaimAction {
  action: string
  dueDate: string | null
  mandatory: boolean
}

/** Situação contada pelo ML: título, o que acontece agora e de quem é a vez. */
export interface ClaimSituation {
  title: string | null
  description: string | null
  problem: string | null
  /** seller, buyer ou mediator. */
  actionResponsible: string | null
  dueDate: string | null
}

export interface ClaimResolution {
  reason: string | null
  closedBy: string | null
  benefited: string[]
  date: string | null
}

/** Reclamação ou mediação do Mercado Livre (por enquanto só leitura). */
export interface ClaimView {
  id: string
  mlUserId: string
  claimId: string
  orderId: string | null
  type: string
  stage: string
  status: 'opened' | 'closed'
  reasonText: string | null
  situation: ClaimSituation | null
  /** Tem devolução ligada. */
  hasReturn: boolean
  expectedResolution: string | null
  sellerActions: ClaimAction[]
  awaitingSeller: boolean
  nextDueDate: string | null
  affectsReputation: boolean | null
  reputationDueDate: string | null
  resolution: ClaimResolution | null
  dateCreated: string
  lastUpdated: string
}

export interface ClaimMessage {
  /** complainant (comprador), respondent (vendedor) ou mediator (ML). */
  senderRole: string
  text: string
  date: string
  attachments: number
}

export interface ClaimDetail extends ClaimView {
  messages: ClaimMessage[]
}

export interface ClaimsPage {
  items: ClaimView[]
  total: number
  page: number
  pageSize: number
}

export interface ClaimsSummary {
  open: number
  awaitingSeller: number
}

const conversation = (id: string) => `/mercadolivre/conversations/${encodeURIComponent(id)}`

export const messagesApi = {
  conversations: (query: ConversationsQuery, signal?: AbortSignal) =>
    api<ConversationsPage>(`/mercadolivre/conversations${queryString({ ...query })}`, { signal }),
  conversationsSummary: (signal?: AbortSignal) =>
    api<{ unread: number }>('/mercadolivre/conversations/summary', { signal }),
  syncConversations: () =>
    api<{ unread: number }>('/mercadolivre/conversations/sync', { method: 'POST' }),
  contact: (mlUserId: string, orderId: string, signal?: AbortSignal) =>
    api<ContactView>(`/mercadolivre/conversations/contact${queryString({ mlUserId, orderId })}`, {
      signal,
    }),
  startConversation: (input: StartConversationInput) =>
    api<{ conversationId: string }>('/mercadolivre/conversations/start', {
      method: 'POST',
      body: input,
    }),
  conversation: (id: string, signal?: AbortSignal) =>
    api<Conversation>(conversation(id), { signal }),
  markRead: (id: string) => api<Conversation>(`${conversation(id)}/read`, { method: 'POST' }),
  sendMessage: (id: string, text: string) =>
    api<Conversation>(`${conversation(id)}/messages`, { method: 'POST', body: { text } }),
  attachment: (id: string, filename: string) =>
    api<AttachmentFile>(`${conversation(id)}/attachments/${encodeURIComponent(filename)}`),

  questions: (query: QuestionsQuery, signal?: AbortSignal) =>
    api<QuestionsPage>(`/mercadolivre/questions${queryString({ ...query })}`, { signal }),
  summary: (signal?: AbortSignal) =>
    api<QuestionsSummary>('/mercadolivre/questions/summary', { signal }),
  sync: () => api<QuestionsSummary>('/mercadolivre/questions/sync', { method: 'POST' }),
  answer: (id: string, text: string) =>
    api<Question>(`/mercadolivre/questions/${encodeURIComponent(id)}/answer`, {
      method: 'POST',
      body: { text },
    }),

  claims: (query: ClaimsQuery, signal?: AbortSignal) =>
    api<ClaimsPage>(`/mercadolivre/claims${queryString({ ...query })}`, { signal }),
  claimsSummary: (signal?: AbortSignal) =>
    api<ClaimsSummary>('/mercadolivre/claims/summary', { signal }),
  syncClaims: () => api<ClaimsSummary>('/mercadolivre/claims/sync', { method: 'POST' }),
  claim: (id: string, signal?: AbortSignal) =>
    api<ClaimDetail>(`/mercadolivre/claims/${encodeURIComponent(id)}`, { signal }),
  orderClaims: (orderId: string, signal?: AbortSignal) =>
    api<ClaimView[]>(`/mercadolivre/claims/order/${encodeURIComponent(orderId)}`, { signal }),
}
