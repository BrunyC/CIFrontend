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
  /** Dessas, as paradas há 1 h ou mais (o ML já conta como demora). */
  stale: number
  /** Quando foi feita a mais antiga sem resposta (ISO); null sem nenhuma. */
  oldestUnansweredAt: string | null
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
  proposals: ClaimProposal[]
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

export interface ClaimFile {
  /** Nome no ML (usado para baixar). */
  filename: string
  /** Nome original, para mostrar. */
  name: string
  type: string | null
  size: number | null
}

export interface ClaimMessage {
  /** complainant (comprador), respondent (vendedor) ou mediator (ML). */
  senderRole: string
  receiverRole: string | null
  text: string
  date: string
  attachments: number
  files: ClaimFile[]
}

/** Solução proposta por uma das partes. */
export interface ClaimProposal {
  role: string
  resolution: string
  /** pending, accepted ou rejected. */
  status: string
  percentage: number | null
  date: string | null
}

/** Ação feita pela plataforma (quem e quando). */
export interface ClaimLogEntry {
  action: string
  userId: string
  at: string
  detail: string | null
}

export interface ClaimDetail extends ClaimView {
  messages: ClaimMessage[]
  sellerLog: ClaimLogEntry[]
}

/** Percentuais de reembolso parcial que o ML permite (valores em centavos). */
export interface PartialRefundOffers {
  currency: string
  offers: Array<{ percentage: number; amount: number }>
  suggestedMax: number | null
  minimum: number | null
}

export type ShippingMethod = 'mail' | 'entrusted' | 'personal_delivery' | 'email'

export interface ShippingEvidenceInput {
  shippingMethod: ShippingMethod
  shippingCompanyName?: string
  dateShipped?: string
  dateDelivered?: string
  trackingNumber?: string
  destinationAgency?: string
  receiverName?: string
  receiverId?: string
  receiverEmail?: string
  attachments?: string[]
}

export interface ClaimUploadInput {
  purpose: 'message' | 'evidence'
  filename: string
  contentType: string
  base64: string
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

const claimPath = (id: string) => `/mercadolivre/claims/${encodeURIComponent(id)}`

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
  claim: (id: string, signal?: AbortSignal) => api<ClaimDetail>(claimPath(id), { signal }),
  sendClaimMessage: (id: string, text: string, attachments: string[]) =>
    api<ClaimDetail>(`${claimPath(id)}/messages`, { method: 'POST', body: { text, attachments } }),
  uploadClaimFile: (id: string, input: ClaimUploadInput) =>
    api<{ filename: string }>(`${claimPath(id)}/attachments`, { method: 'POST', body: input }),
  claimAttachment: (id: string, filename: string) =>
    api<AttachmentFile>(`${claimPath(id)}/attachments/${encodeURIComponent(filename)}`),
  claimRefund: (id: string) => api<ClaimDetail>(`${claimPath(id)}/refund`, { method: 'POST' }),
  claimPartialRefundOffers: (id: string, signal?: AbortSignal) =>
    api<PartialRefundOffers>(`${claimPath(id)}/partial-refund`, { signal }),
  claimPartialRefund: (id: string, percentage: number) =>
    api<ClaimDetail>(`${claimPath(id)}/partial-refund`, { method: 'POST', body: { percentage } }),
  claimAllowReturn: (id: string) =>
    api<ClaimDetail>(`${claimPath(id)}/allow-return`, { method: 'POST' }),
  claimDispute: (id: string) => api<ClaimDetail>(`${claimPath(id)}/dispute`, { method: 'POST' }),
  claimShippingEvidence: (id: string, input: ShippingEvidenceInput) =>
    api<ClaimDetail>(`${claimPath(id)}/shipping-evidence`, { method: 'POST', body: input }),
  claimShippingPromise: (id: string, handlingDate: string) =>
    api<ClaimDetail>(`${claimPath(id)}/shipping-promise`, {
      method: 'POST',
      body: { handlingDate },
    }),
  orderClaims: (orderId: string, signal?: AbortSignal) =>
    api<ClaimView[]>(`/mercadolivre/claims/order/${encodeURIComponent(orderId)}`, { signal }),
}
