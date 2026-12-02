import { describe, expect, it } from 'vitest'
import { centsToInput, formatMoney, formatMoneyRange, parseMoneyInput } from './money'

// O Intl usa espaço não separável entre "R$" e o número.
const plain = (s: string) => s.replace(/\s/g, ' ')

describe('money', () => {
  it('formata centavos em reais', () => {
    expect(plain(formatMoney(123456))).toBe('R$ 1.234,56')
    expect(plain(formatMoney(0))).toBe('R$ 0,00')
    expect(formatMoney(null)).toBe('—')
  })

  it('formata faixa de preço', () => {
    expect(plain(formatMoneyRange(4990, 4990))).toBe('R$ 49,90')
    expect(plain(formatMoneyRange(4990, 5490))).toBe('R$ 49,90 – R$ 54,90')
    expect(formatMoneyRange(null, null)).toBe('—')
  })

  it('converte centavos para o campo', () => {
    expect(centsToInput(1250)).toBe('12,50')
    expect(centsToInput(null)).toBe('')
  })

  it.each([
    ['12', 1200],
    ['12,5', 1250],
    ['12,50', 1250],
    ['1.234,56', 123456],
    ['1234.56', 123456],
    ['1.234', 123400],
    ['R$ 49,90', 4990],
    ['0,10', 10],
  ])('interpreta "%s" como %i centavos', (input, cents) => {
    expect(parseMoneyInput(input)).toBe(cents)
  })

  it('vazio vira null', () => {
    expect(parseMoneyInput('  ')).toBeNull()
  })

  it.each(['abc', '12,345', '-5', '1,2,3', '12.3.4'])('rejeita "%s"', (input) => {
    expect(parseMoneyInput(input)).toBeUndefined()
  })
})
