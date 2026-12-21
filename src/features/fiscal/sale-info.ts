import { formatDocument } from '@/lib/brazil'
import type { NfePreview } from './nfe-api'

/** Forma de pagamento da NF-e (tPag) por extenso. */
export const NFE_PAYMENT_TYPE_LABELS: Record<string, string> = {
  '01': 'Dinheiro',
  '03': 'Cartão de crédito',
  '04': 'Cartão de débito',
  '15': 'Boleto',
  '17': 'Pix',
  '18': 'Transferência bancária ou carteira digital',
  '90': 'Sem pagamento',
  '99': 'Outros',
}

const SHIPPING_MODES: Record<0 | 1 | 9, string> = {
  0: 'Por conta do vendedor (frete grátis ou pago pela loja)',
  1: 'Por conta do comprador',
  9: 'Sem transporte (retirada ou entrega em mãos)',
}

/**
 * Linhas "rótulo: valor" com presença, intermediador, pagamento e frete da
 * prévia. Campos ausentes (prévias antigas) ficam de fora.
 */
export function saleInfo(preview: NfePreview): Array<{ label: string; value: string }> {
  const lines: Array<{ label: string; value: string }> = []
  if (preview.presence) {
    lines.push({
      label: 'Presença do comprador',
      value: preview.presence === 'in_person' ? 'Presencial (no balcão)' : 'Pela internet',
    })
  }
  const intermediary = preview.saleIntermediary
  if (intermediary === 'none') {
    lines.push({ label: 'Intermediador', value: 'Sem intermediador (venda na loja própria)' })
  } else if (intermediary) {
    lines.push({
      label: 'Intermediador',
      value: `CNPJ ${formatDocument(intermediary.document)}, vendedor ${intermediary.sellerId}`,
    })
  }
  if (preview.paymentType) {
    lines.push({
      label: 'Forma de pagamento',
      value: NFE_PAYMENT_TYPE_LABELS[preview.paymentType] ?? preview.paymentType,
    })
  }
  if (preview.shippingMode !== undefined) {
    lines.push({ label: 'Frete', value: SHIPPING_MODES[preview.shippingMode] })
  }
  return lines
}
