import type { ClaimProposal, ClaimView } from './messages-api'

/** Tipos de reclamação do ML (o código cru aparece se vier um novo). */
const TYPE_LABELS: Record<string, string> = {
  mediations: 'Reclamação',
  return: 'Devolução',
  returns: 'Devolução',
  fulfillment: 'Reclamação (Full)',
  cancel_purchase: 'Cancelamento pelo comprador',
  cancel_sale: 'Cancelamento pelo vendedor',
  change: 'Troca',
  ml_case: 'Cancelamento por atraso no envio',
  service: 'Reclamação de serviço',
}

/** Etapa: entre as partes ou já com o ML decidindo. */
const STAGE_LABELS: Record<string, string> = {
  claim: 'Negociação com o comprador',
  dispute: 'Em mediação do Mercado Livre',
  recontact: 'Reaberta depois de encerrada',
  stale: 'Com o Mercado Livre',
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
  allow_return_label: 'Gerar etiqueta de devolução',
  send_tracking_number: 'Informar o rastreamento',
  return_review: 'Revisar a devolução recebida',
  allow_partial_refund: 'Oferecer reembolso parcial',
  send_potential_shipping: 'Informar envio do produto',
  add_shipping_evidence: 'Enviar comprovante de envio',
  open_dispute: 'Pedir mediação do Mercado Livre',
  send_attachments: 'Enviar anexos',
  return_review_ok: 'Confirmar devolução recebida',
  return_review_fail: 'Recusar a devolução recebida',
}

/** Como o ML encerrou (resolution.reason). */
const CLOSE_REASON_LABELS: Record<string, string> = {
  already_shipped: 'Produto a caminho',
  buyer_claim_opened: 'Comprador abriu outra reclamação',
  buyer_dispute_opened: 'Comprador abriu outra reclamação em mediação',
  charged_back: 'Contestação no cartão',
  coverage_decision: 'Mercado Livre cobriu o valor',
  found_missing_parts: 'Comprador encontrou as partes que faltavam',
  item_returned: 'Produto devolvido',
  no_bpp: 'Encerrada sem cobertura do Mercado Livre',
  not_delivered: 'Produto não entregue',
  opened_claim_by_mistake: 'Comprador abriu por engano',
  partial_refunded: 'Reembolso parcial ao comprador',
  payment_refunded: 'Dinheiro devolvido ao comprador',
  prefered_to_keep_product: 'Comprador preferiu ficar com o produto',
  reimbursed: 'Reembolso',
  respondent_timeout: 'Vendedor não respondeu a tempo',
  return_canceled: 'Comprador cancelou a devolução',
  return_expired: 'Devolução venceu sem envio',
  seller_asked_to_close_claim: 'Vendedor pediu para encerrar',
  seller_did_not_help: 'Comprador resolveu sem o vendedor',
  seller_explained_functions: 'Vendedor explicou como o produto funciona',
  seller_sent_product: 'Vendedor enviou o produto',
  timeout: 'Comprador não agiu a tempo',
  worked_out_with_seller: 'Resolvido com o vendedor fora do Mercado Livre',
  low_cost: 'Frete da devolução mais caro que o produto',
  item_changed: 'Troca feita',
  change_expired: 'Prazo da troca venceu',
  change_cancelled_buyer: 'Comprador cancelou a troca',
  change_cancelled_seller: 'Vendedor cancelou a troca',
  change_cancelled_meli: 'Mercado Livre cancelou a troca',
}

/** De quem é a vez, pelo ML. */
const RESPONSIBLE_LABELS: Record<string, string> = {
  seller: 'Sua vez de agir',
  respondent: 'Sua vez de agir',
  buyer: 'Aguardando o comprador',
  complainant: 'Aguardando o comprador',
  mediator: 'Aguardando o Mercado Livre',
}

/** A doc do ML fala em seller, mas o ML real devolve respondent. */
export function isSellerTurn(role: string | null): boolean {
  return role === 'seller' || role === 'respondent'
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

export function closeReasonLabel(reason: string): string {
  return CLOSE_REASON_LABELS[reason] ?? reason
}

export function responsibleLabel(role: string): string {
  return RESPONSIBLE_LABELS[role] ?? role
}

export function senderRoleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role
}

/** Para quem foi a mensagem ("Você → comprador", "Comprador → Mercado Livre"). */
const RECEIVER_LABELS: Record<string, string> = {
  complainant: 'comprador',
  respondent: 'você',
  mediator: 'Mercado Livre',
}

export function receiverRoleLabel(role: string): string {
  return RECEIVER_LABELS[role] ?? role
}

/**
 * Título da lista de ações do vendedor: com ação obrigatória o ML espera
 * resposta; sem, são só opções (ex.: na mediação, a vez é do ML).
 */
export function sellerActionsTitle(actions: { mandatory: boolean }[]): string {
  return actions.some((a) => a.mandatory)
    ? 'O Mercado Livre espera de você'
    : 'Se quiser, você ainda pode'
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

/** Ações do vendedor que a plataforma executa. */
export const SELLER_ACTIONS = {
  messageComplainant: 'send_message_to_complainant',
  messageMediator: 'send_message_to_mediator',
  refund: 'refund',
  partialRefund: 'allow_partial_refund',
  allowReturn: 'allow_return',
  openDispute: 'open_dispute',
  shippingEvidence: 'add_shipping_evidence',
  shippingPromise: 'send_potential_shipping',
} as const

export function canDo(claim: Pick<ClaimView, 'status' | 'sellerActions'>, action: string): boolean {
  return claim.status === 'opened' && claim.sellerActions.some((a) => a.action === action)
}

/** Para quem vai a mensagem (igual ao servidor): na mediação, só o mediador. */
export function messageReceiver(
  claim: Pick<ClaimView, 'status' | 'stage' | 'sellerActions'>,
): 'complainant' | 'mediator' | null {
  const toMediator = canDo(claim, SELLER_ACTIONS.messageMediator)
  if (claim.stage === 'dispute') return toMediator ? 'mediator' : null
  if (canDo(claim, SELLER_ACTIONS.messageComplainant)) return 'complainant'
  return toMediator ? 'mediator' : null
}

/** Mensagem da reclamação: limite conferido também no servidor. */
export const CLAIM_MESSAGE_MAX_LENGTH = 2000

export function claimMessageProblem(text: string): string | null {
  const t = text.trim()
  if (!t) return 'Escreva a mensagem'
  if (t.length > CLAIM_MESSAGE_MAX_LENGTH) {
    return `Use no máximo ${CLAIM_MESSAGE_MAX_LENGTH} caracteres`
  }
  return null
}

/**
 * Anexo que passa pelo servidor: o pedido tem limite de 2 MB e vai em base64
 * (+33%), então o arquivo pronto fica em até 1,4 MB. Fotos são reduzidas.
 */
export const CLAIM_FILE_MAX_BYTES = 1_400_000
export const CLAIM_FILE_ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf'

export type ProposalTone = 'pending' | 'accepted' | 'rejected'

const PROPOSAL_STATUS: Record<string, string> = {
  pending: 'aguardando resposta',
  accepted: 'aceita',
  rejected: 'recusada',
}

/** "Você ofereceu reembolso parcial de 50% (aguardando resposta)". */
export function proposalLabel(p: ClaimProposal): string {
  const who =
    p.role === 'respondent'
      ? 'Você propôs'
      : p.role === 'mediator'
        ? 'O Mercado Livre propôs'
        : 'O comprador pediu'
  const what =
    p.resolution === 'partial_refund' && p.percentage !== null
      ? `reembolso parcial de ${p.percentage}%`
      : expectedResolutionLabel(p.resolution).toLowerCase()
  return `${who} ${what} (${PROPOSAL_STATUS[p.status] ?? p.status})`
}
