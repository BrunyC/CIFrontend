import { describe, expect, it } from 'vitest'
import { dailySalesText, daysLeftText } from './running-out'

describe('estoque acabando', () => {
  it('dias que faltam', () => {
    expect(daysLeftText(0)).toBe('Acabou')
    expect(daysLeftText(1)).toBe('Acaba em 1 dia')
    expect(daysLeftText(5)).toBe('Acaba em 5 dias')
  })

  it('vendas por dia com uma casa abaixo de 10', () => {
    expect(dailySalesText(0.43)).toBe('0,4 por dia')
    expect(dailySalesText(12.6)).toBe('13 por dia')
  })
})
