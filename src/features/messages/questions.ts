import type { QuestionStatus } from './messages-api'

/** Limite do Mercado Livre para a resposta. */
export const ANSWER_MAX_LENGTH = 2000

export const QUESTION_STATUS_LABELS: Record<QuestionStatus, string> = {
  UNANSWERED: 'Sem resposta',
  ANSWERED: 'Respondida',
  CLOSED_UNANSWERED: 'Encerrada sem resposta',
  UNDER_REVIEW: 'Em revisão no ML',
  BANNED: 'Bloqueada pelo ML',
  DELETED: 'Apagada',
  DISABLED: 'Desativada',
}

export type WaitTone = 'ok' | 'soon' | 'late'

/**
 * Há quanto tempo o comprador espera. O ML mede o tempo de resposta na
 * reputação: depois de 1 h já é demora; depois de 24 h, atraso.
 */
export function waitTone(dateCreated: string, now: Date): WaitTone {
  const hours = (now.getTime() - new Date(dateCreated).getTime()) / 3_600_000
  if (hours >= 24) return 'late'
  if (hours >= 1) return 'soon'
  return 'ok'
}

/**
 * Selo da pergunta parada ("Parada há 3 h", "Parada há 2 dias"); null
 * enquanto ainda não passou de 1 h.
 */
export function staleLabel(dateCreated: string, now: Date): string | null {
  const hours = Math.floor((now.getTime() - new Date(dateCreated).getTime()) / 3_600_000)
  if (hours < 1) return null
  if (hours < 24) return `Parada há ${hours} h`
  const days = Math.floor(hours / 24)
  return `Parada há ${days} ${days === 1 ? 'dia' : 'dias'}`
}

/** Problema na resposta antes de enviar; null quando dá para enviar. */
export function answerProblem(text: string): string | null {
  const trimmed = text.trim()
  if (!trimmed) return 'Escreva a resposta'
  if (trimmed.length > ANSWER_MAX_LENGTH) {
    return `Use no máximo ${ANSWER_MAX_LENGTH} caracteres`
  }
  // O ML recusa dados de contato: avisa antes de enviar.
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(trimmed)) {
    return 'O Mercado Livre não aceita e-mail na resposta'
  }
  if (/https?:\/\/|www\./i.test(trimmed)) {
    return 'O Mercado Livre não aceita links na resposta'
  }
  return null
}
