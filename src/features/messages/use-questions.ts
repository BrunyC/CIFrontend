import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { messagesApi, type QuestionsQuery } from './messages-api'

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
