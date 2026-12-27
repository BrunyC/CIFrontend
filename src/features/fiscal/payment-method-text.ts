import { PAYMENT_METHOD_LABELS, type PaymentMethod } from '@/features/orders/payment'

/** Como a forma de pagamento do pedido aparece na nota (sem forma: "Outros"). */
export function paymentMethodText(method: PaymentMethod | null): string {
  return method ? PAYMENT_METHOD_LABELS[method] : 'Não informada (sai como "Outros")'
}
