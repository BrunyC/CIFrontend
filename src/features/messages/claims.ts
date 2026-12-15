import type { ClaimView } from './messages-api'

/** Tipos de reclamação do ML (o código cru aparece se vier um novo). */
const TYPE_LABELS: Record<string, string> = {
  mediations: 'Reclamação',
  return: 'Devolução',
  returns: 'Devolução',
  fulfillment: 'Reclamação (Full)',
  cancel_purchase: 'Cancelamento pelo comprador',
  cancel_sale: 'Cancelamento pelo vendedor',
  change: 'Troca',
  ml_case: 'Caso aberto pelo Mercado Livre',
  service: 'Reclamação de serviço',
}

/** Etapa: entre as partes ou já com o ML decidindo. */
const STAGE_LABELS: Record<string, string> = {
  claim: 'Negociação com o comprador',
  dispute: 'Em mediação do Mercado Livre',
  recontact: 'Comprador voltou a reclamar',
  stale: 'Parada',
  none: '',
}

/** O que o comprador pede para resolver. */
const RESOLUTION_LABELS: Record<string, string> = {
  refund: 'Reembolso',
  partial_refund: 'Reembolso parcial',
  product: 'Receber o produto',
  change_product: 'Trocar o produto',
  return_product: 'Devolver o produto',
  other: 'Outra solução',
}

/** Ações que o ML libera para o vendedor. */
const ACTION_LABELS: Record<string, string> = {
  send_message_to_complainant: 'Responder ao comprador',
  send_message_to_mediator: 'Responder ao mediador',
  refund: 'Devolver o dinheiro',
  allow_return: 'Aceitar a devolução',
  allow_partial_refund: 'Oferecer reembolso parcial',
  send_potential_shipping: 'Informar envio do produto',
  add_shipping_evidence: 'Enviar comprovante de envio',
  open_dispute: 'Pedir mediação do Mercado Livre',
  send_attachments: 'Enviar anexos',
  return_review_ok: 'Confirmar devolução recebida',
  return_review_fail: 'Recusar a devolução recebida',
}

/** Quem escreveu cada mensagem da reclamação. */
const ROLE_LABELS: Record<string, string> = {
  complainant: 'Comprador',
  respondent: 'Você',
  mediator: 'Mercado Livre',
}

export function claimTypeLabel(type: string): string {
  return TYPE_LABELS[type] ?? type
}

export function claimStageLabel(stage: string): string {
  return STAGE_LABELS[stage] ?? stage
}

export function expectedResolutionLabel(code: string): string {
  return RESOLUTION_LABELS[code] ?? code
}

export function claimActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action
}

export function senderRoleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role
}

/** Como terminou: a favor de quem (vazio enquanto aberta). */
export function claimOutcome(claim: Pick<ClaimView, 'status' | 'resolution'>): string | null {
  if (claim.status !== 'closed') return null
  const benefited = claim.resolution?.benefited ?? []
  if (benefited.includes('complainant') && benefited.includes('respondent')) {
    return 'Encerrada com acordo'
  }
  if (benefited.includes('complainant')) return 'Encerrada a favor do comprador'
  if (benefited.includes('respondent')) return 'Encerrada a seu favor'
  return 'Encerrada'
}

export type DueTone = 'ok' | 'soon' | 'late'

/** Prazo da próxima ação: menos de 24 h é urgente; vencido, atrasado. */
export function dueTone(iso: string, now: Date): DueTone {
  const ms = new Date(iso).getTime() - now.getTime()
  if (ms <= 0) return 'late'
  return ms < 24 * 3_600_000 ? 'soon' : 'ok'
}

/** Data curta em pt-BR (dd/mm/aaaa, hh:mm). */
export function dueLabel(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Página da venda no ML, onde o vendedor responde a reclamação. */
export function claimMeliUrl(claim: Pick<ClaimView, 'orderId'>): string {
  return claim.orderId
    ? `https://www.mercadolivre.com.br/vendas/${claim.orderId}/detalhe`
    : 'https://www.mercadolivre.com.br/vendas/omni/lista'
}
