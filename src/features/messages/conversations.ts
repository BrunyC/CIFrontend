import type { ConversationMessage } from './messages-api'

/** Situação da mensagem do vendedor que vale mostrar (a normal não aparece). */
export function messageStatusLabel(m: ConversationMessage): string | null {
  switch (m.status) {
    case 'pending_review':
      return 'Em revisão pelo Mercado Livre'
    case 'rejected':
    case 'moderated':
      return m.moderationReason
        ? `Recusada pelo Mercado Livre (${moderationLabel(m.moderationReason)})`
        : 'Recusada pelo Mercado Livre'
    default:
      return null
  }
}

const MODERATION_LABELS: Record<string, string> = {
  OUT_OF_PLACE_LANGUAGE: 'linguagem imprópria',
  SOCIAL_NETWORK_LINK: 'link de rede social',
  LINK_SHORT_URL: 'link encurtado',
  AUTOMATIC_MESSAGE: 'mensagem automática',
  PERSONAL_DATA: 'dados pessoais',
  LINK_MERCADOPAGO: 'link do Mercado Pago',
  ML_LINKS_PAYPAL: 'link do PayPal',
  EVASION_CLAIM_SELLER: 'tentativa de evitar reclamação',
}

export function moderationLabel(reason: string): string {
  return MODERATION_LABELS[reason] ?? reason
}

/** Problema na mensagem antes de enviar; null quando dá para enviar. */
export function messageProblem(text: string, maxLength: number): string | null {
  const trimmed = text.trim()
  if (!trimmed) return 'Escreva a mensagem'
  if (trimmed.length > maxLength) return `Use no máximo ${maxLength} caracteres`
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(trimmed)) {
    return 'O Mercado Livre não aceita e-mail na mensagem'
  }
  return null
}

/** Separa as mensagens por dia, para os rótulos "Hoje", "Ontem", "12/12". */
export function dayLabel(iso: string, now: Date): string {
  const day = new Date(iso)
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diff = Math.round((start(now) - start(day)) / 86_400_000)
  if (diff === 0) return 'Hoje'
  if (diff === 1) return 'Ontem'
  return day.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    ...(day.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  })
}

/** Tamanho do anexo para mostrar ("120 KB", "2,5 MB"). */
export function fileSize(bytes: number | null): string | null {
  if (bytes === null) return null
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}

/** Endereço da conversa na aba Mensagens. */
export function conversationPath(id: string): string {
  return `/mensagens?aba=pos-venda&conversa=${encodeURIComponent(id)}`
}
