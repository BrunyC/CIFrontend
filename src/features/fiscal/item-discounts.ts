import { formatMoney, parseMoneyInput } from '@/lib/money'
import type { OrderDetail } from '@/features/orders/orders-api'

/** Desconto indicado por produto, conferido como o backend confere. */
export type ItemDiscountsResult =
  | { ok: true; discounts: number[]; indicated: number; rest: number }
  | { ok: false; errors: Record<number, string>; message: string | null }

export function buildItemDiscounts(
  order: Pick<OrderDetail, 'discount' | 'items'>,
  drafts: readonly string[],
): ItemDiscountsResult {
  const errors: Record<number, string> = {}
  const discounts = order.items.map((item, k) => {
    const cents = parseMoneyInput(drafts[k] ?? '')
    if (cents === undefined) {
      errors[k] = 'Valor inválido'
      return 0
    }
    const value = cents ?? 0
    if (value > item.total) errors[k] = `Até ${formatMoney(item.total)}`
    return value
  })
  const indicated = discounts.reduce((s, d) => s + d, 0)
  const over =
    indicated > order.discount
      ? `A soma (${formatMoney(indicated)}) passa do desconto do pedido (${formatMoney(order.discount)})`
      : null
  if (Object.keys(errors).length > 0 || over) return { ok: false, errors, message: over }
  return { ok: true, discounts, indicated, rest: order.discount - indicated }
}

/** Há desconto indicado em algum produto. */
export function hasItemDiscounts(order: Pick<OrderDetail, 'items'>): boolean {
  return order.items.some((i) => (i.discount ?? 0) > 0)
}
