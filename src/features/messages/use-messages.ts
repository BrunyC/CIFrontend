import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  messagesApi,
  type ClaimsQuery,
  type ConversationsQuery,
  type QuestionsQuery,
} from './messages-api'

export const questionKeys = {
  all: ['questions'] as const,
  lists: () => [...questionKeys.all, 'list'] as const,
  list: (query: QuestionsQuery) => [...questionKeys.lists(), query] as const,
  summary: () => [...questionKeys.all, 'summary'] as const,
}

/** Perguntas novas chegam pelo aviso do ML: a lista se atualiza sozinha. */
const REFRESH_MS = 60_000

export function useQuestions(query: QuestionsQuery) {
  return useQuery({
    queryKey: questionKeys.list(query),
    queryFn: ({ signal }) => messagesApi.questions(query, signal),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  })
}

/** Quantas perguntas esperam resposta (selo do menu). */
export function useQuestionsSummary() {
  return useQuery({
    queryKey: questionKeys.summary(),
    queryFn: ({ signal }) => messagesApi.summary(signal),
    refetchInterval: REFRESH_MS,
  })
}

export const conversationKeys = {
  all: ['conversations'] as const,
  lists: () => [...conversationKeys.all, 'list'] as const,
  list: (query: ConversationsQuery) => [...conversationKeys.lists(), query] as const,
  detail: (id: string) => [...conversationKeys.all, 'detail', id] as const,
  summary: () => [...conversationKeys.all, 'summary'] as const,
}

export function useConversations(query: ConversationsQuery) {
  return useQuery({
    queryKey: conversationKeys.list(query),
    queryFn: ({ signal }) => messagesApi.conversations(query, signal),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  })
}

/** Conversa aberta: relê mais vezes, o comprador pode estar respondendo. */
export function useConversation(id: string | null) {
  return useQuery({
    queryKey: conversationKeys.detail(id ?? ''),
    queryFn: ({ signal }) => messagesApi.conversation(id as string, signal),
    enabled: id !== null,
    refetchInterval: 20_000,
  })
}

/** Conversas com mensagem não lida (selo do menu). */
export function useConversationsSummary() {
  return useQuery({
    queryKey: conversationKeys.summary(),
    queryFn: ({ signal }) => messagesApi.conversationsSummary(signal),
    refetchInterval: REFRESH_MS,
  })
}

export const claimKeys = {
  all: ['claims'] as const,
  lists: () => [...claimKeys.all, 'list'] as const,
  list: (query: ClaimsQuery) => [...claimKeys.lists(), query] as const,
  detail: (id: string) => [...claimKeys.all, 'detail', id] as const,
  order: (orderId: string) => [...claimKeys.all, 'order', orderId] as const,
  summary: () => [...claimKeys.all, 'summary'] as const,
}

export function useClaims(query: ClaimsQuery) {
  return useQuery({
    queryKey: claimKeys.list(query),
    queryFn: ({ signal }) => messagesApi.claims(query, signal),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  })
}

/** Reclamação aberta na tela: mensagens do comprador e do ML. */
export function useClaim(id: string | null) {
  return useQuery({
    queryKey: claimKeys.detail(id ?? ''),
    queryFn: ({ signal }) => messagesApi.claim(id as string, signal),
    enabled: id !== null,
    refetchInterval: REFRESH_MS,
  })
}

/** Reclamações abertas (selo do menu e da aba). */
export function useClaimsSummary() {
  return useQuery({
    queryKey: claimKeys.summary(),
    queryFn: ({ signal }) => messagesApi.claimsSummary(signal),
    refetchInterval: REFRESH_MS,
  })
}

/** Reclamações de uma venda do ML (detalhe do pedido). */
export function useOrderClaims(orderId: string | null) {
  return useQuery({
    queryKey: claimKeys.order(orderId ?? ''),
    queryFn: ({ signal }) => messagesApi.orderClaims(orderId as string, signal),
    enabled: orderId !== null,
    refetchInterval: REFRESH_MS,
  })
}
