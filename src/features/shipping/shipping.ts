import type { OrderShipment } from '@/features/orders/orders-api'

/** Como o pacote chega ao comprador (tipo logístico do Mercado Envios). */
const LOGISTIC_LABELS: Record<string, string> = {
  drop_off: 'Agência dos Correios',
  xd_drop_off: 'Agência Mercado Livre',
  cross_docking: 'Coleta',
  self_service: 'Flex',
  fulfillment: 'Full',
}

export function logisticLabel(shipment: OrderShipment | null): string {
  if (!shipment) return 'Por conta própria'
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

/** Situação da etiqueta de envio do pedido. */
export function labelState(shipment: OrderShipment | null): LabelState {
  if (!shipment) {
    return { label: 'Sem etiqueta do canal', tone: 'muted', printable: false }
  }
  if (shipment.logisticType === 'fulfillment') {
    return {
      label: 'Enviado pelo Full',
      tone: 'muted',
      printable: false,
      hint: 'O Mercado Livre separa e despacha do armazém dele.',
    }
  }
  if (shipment.substatus === 'invoice_pending') {
    return {
      label: 'Aguardando nota fiscal',
      tone: 'warning',
      printable: false,
      hint: 'O Mercado Livre só libera a etiqueta depois que a nota fiscal do pedido é enviada.',
    }
  }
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
