import type { OrderChannel, OrderInvoiceSummary, OrderShipment } from '@/features/orders/orders-api'

/** Como o pacote chega ao comprador (tipo logístico do Mercado Envios). */
const LOGISTIC_LABELS: Record<string, string> = {
  drop_off: 'Agência dos Correios',
  xd_drop_off: 'Agência Mercado Livre',
  cross_docking: 'Coleta',
  self_service: 'Flex',
  fulfillment: 'Full',
}

/** Tipo do envio na Nuvemshop (fulfillment order). */
const NUVEMSHOP_LOGISTIC_LABELS: Record<string, string> = {
  ship: 'Envio da loja',
  pickup: 'Retirada',
  'non-shippable': 'Sem envio',
}

export function logisticLabel(
  shipment: OrderShipment | null,
  channel: OrderChannel = 'mercadolivre',
): string {
  if (!shipment) return 'Por conta própria'
  if (channel === 'nuvemshop') {
    return NUVEMSHOP_LOGISTIC_LABELS[shipment.logisticType ?? ''] ?? 'Envio da loja'
  }
  return LOGISTIC_LABELS[shipment.logisticType ?? ''] ?? 'Mercado Envios'
}

export type LabelTone = 'muted' | 'info' | 'warning' | 'success'

export interface LabelState {
  label: string
  tone: LabelTone
  /** O ML libera a etiqueta agora (impressa ou não). */
  printable: boolean
  /** Explicação curta para a dica da tela. */
  hint?: string
}

/** Situação da etiqueta de envio do pedido (a nota explica o "aguardando nota"). */
export function labelState(
  shipment: OrderShipment | null,
  invoice: OrderInvoiceSummary | null = null,
  channel: OrderChannel = 'mercadolivre',
): LabelState {
  if (!shipment) {
    return { label: 'Sem etiqueta do canal', tone: 'muted', printable: false }
  }
  if (channel === 'nuvemshop') return nuvemshopLabelState(shipment)
  if (shipment.logisticType === 'fulfillment') {
    return {
      label: 'Enviado pelo Full',
      tone: 'muted',
      printable: false,
      hint: 'O Mercado Livre separa e despacha do armazém dele.',
    }
  }
  if (shipment.substatus === 'invoice_pending') return invoicePendingState(invoice)
  switch (shipment.status) {
    case 'ready_to_ship':
      return shipment.substatus === 'printed'
        ? { label: 'Etiqueta impressa', tone: 'success', printable: true }
        : { label: 'Etiqueta pronta', tone: 'info', printable: true }
    case 'pending':
    case 'handling':
      return {
        label: 'Etiqueta ainda não liberada',
        tone: 'muted',
        printable: false,
        hint: 'O Mercado Livre libera a etiqueta perto do prazo de despacho.',
      }
    case 'shipped':
      return { label: 'Despachado', tone: 'success', printable: false }
    case 'delivered':
      return { label: 'Entregue', tone: 'success', printable: false }
    default:
      return { label: 'Sem etiqueta', tone: 'muted', printable: false }
  }
}

/**
 * Na Nuvemshop a etiqueta sai pelo painel da loja (ou pelo app de frete
 * dela); aqui só mostramos a etapa do envio.
 */
function nuvemshopLabelState(shipment: OrderShipment): LabelState {
  switch (shipment.status) {
    case 'dispatched':
      return { label: 'Despachado', tone: 'success', printable: false }
    case 'delivered':
      return { label: 'Entregue', tone: 'success', printable: false }
    case 'ready_for_pickup':
      return { label: 'Pronto para retirada', tone: 'info', printable: false }
    case 'packed':
      return { label: 'Embalado', tone: 'info', printable: false }
    default:
      return {
        label: 'Etiqueta pela Nuvemshop',
        tone: 'muted',
        printable: false,
        hint: 'A etiqueta sai pelo painel da Nuvemshop ou pelo app de frete da loja.',
      }
  }
}

export type DeadlineTone = 'late' | 'today' | 'soon' | 'ok'

/** Dia (AAAA-MM-DD) no horário de Brasília. */
function brazilDay(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(date)
}

const shortDate = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
})

/** Prazo de despacho em palavras ("Hoje", "Atrasado desde 08/12"...). */
export function deadlineState(
  iso: string | null,
  now: Date = new Date(),
): { text: string; tone: DeadlineTone } | null {
  if (!iso) return null
  const deadline = new Date(iso)
  if (Number.isNaN(deadline.getTime())) return null
  const day = brazilDay(deadline)
  const today = brazilDay(now)
  const tomorrow = brazilDay(new Date(now.getTime() + 24 * 60 * 60 * 1000))
  if (day < today) return { text: `Atrasado desde ${shortDate.format(deadline)}`, tone: 'late' }
  if (day === today) return { text: 'Hoje', tone: 'today' }
  if (day === tomorrow) return { text: 'Amanhã', tone: 'soon' }
  return { text: shortDate.format(deadline), tone: 'ok' }
}

/** Baixa o arquivo devolvido pela API (base64) com o nome sugerido. */
export function downloadBase64(file: { filename: string; contentType: string; base64: string }) {
  const bytes = Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([bytes], { type: file.contentType }))
  const a = document.createElement('a')
  a.href = url
  a.download = file.filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * O ML segura a etiqueta até receber a NF-e. A nota emitida aqui ainda não é
 * enviada a ele: a tela deixa claro se falta emitir ou só enviar.
 */
function invoicePendingState(invoice: OrderInvoiceSummary | null): LabelState {
  const base = { tone: 'warning', printable: false } as const
  switch (invoice?.status) {
    case 'authorized':
      return {
        ...base,
        label: 'Nota emitida, falta enviar ao ML',
        hint: `A NF-e${invoice.number ? ` nº ${invoice.number}` : ''} já foi emitida, mas o envio da nota ao Mercado Livre ainda não existe no sistema. O ML só libera a etiqueta depois de recebê-la.`,
      }
    case 'processing':
      return {
        ...base,
        label: 'Nota em emissão',
        hint: 'A nota está sendo autorizada. O ML só libera a etiqueta depois de recebê-la.',
      }
    case 'rejected':
      return {
        ...base,
        label: 'Nota rejeitada',
        hint: 'Corrija o pedido e emita a nota de novo. O ML só libera a etiqueta depois de recebê-la.',
      }
    default:
      return {
        ...base,
        label: 'Aguardando nota fiscal',
        hint: 'Emita a nota no pedido. O ML só libera a etiqueta depois de recebê-la.',
      }
  }
}
