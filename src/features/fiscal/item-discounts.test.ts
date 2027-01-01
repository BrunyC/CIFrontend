import { describe, expect, it } from 'vitest'
import type { OrderDetail } from '@/features/orders/orders-api'
import { formatMoney } from '@/lib/money'
import { buildItemDiscounts, hasItemDiscounts } from './item-discounts'

const order = {
  discount: 1000,
  items: [
    { total: 4000, discount: 0 },
    { total: 500, discount: 0 },
  ],
} as unknown as Pick<OrderDetail, 'discount' | 'items'>

describe('buildItemDiscounts', () => {
  it('em branco é zero; o resto fica para o rateio', () => {
    expect(buildItemDiscounts(order, ['', '3,00'])).toEqual({
      ok: true,
      discounts: [0, 300],
      indicated: 300,
      rest: 700,
    })
  })

  it('aponta item acima do valor, texto inválido e soma acima do desconto', () => {
    expect(buildItemDiscounts(order, ['abc', '6,00'])).toEqual({
      ok: false,
      errors: { 0: 'Valor inválido', 1: `Até ${formatMoney(500)}` },
      message: null,
    })
    const over = buildItemDiscounts(order, ['10,00', '1,00'])
    expect(over.ok).toBe(false)
    expect(!over.ok && over.message).toMatch(/passa do desconto do pedido/)
  })

  it('sabe se há desconto indicado', () => {
    expect(hasItemDiscounts(order)).toBe(false)
    expect(
      hasItemDiscounts({ items: [{ discount: 100 }] } as unknown as Pick<OrderDetail, 'items'>),
    ).toBe(true)
  })
})
