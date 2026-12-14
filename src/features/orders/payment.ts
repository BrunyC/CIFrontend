/** Formas de pagamento (e de reembolso), na ordem de exibição. */
export const PAYMENT_METHODS = [
  'pix',
  'cash',
  'credit_card',
  'debit_card',
  'boleto',
  'bank_transfer',
  'other',
] as const

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'Pix',
  cash: 'Dinheiro',
  credit_card: 'Cartão de crédito',
  debit_card: 'Cartão de débito',
  boleto: 'Boleto',
  bank_transfer: 'Transferência bancária',
  other: 'Outra forma',
}

export function isPaymentMethod(value: string): value is PaymentMethod {
  return (PAYMENT_METHODS as readonly string[]).includes(value)
}
