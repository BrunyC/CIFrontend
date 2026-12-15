import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { messagesApi, type ConversationsQuery, type QuestionsQuery } from './messages-api'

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
