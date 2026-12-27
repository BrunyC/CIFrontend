import { describe, expect, it } from 'vitest'
import { paymentMethodText } from './payment-method-text'

describe('paymentMethodText', () => {
  it('mostra a forma do pedido ou avisa que sai como "Outros"', () => {
    expect(paymentMethodText('pix')).toBe('Pix')
    expect(paymentMethodText('other')).toBe('Outra forma')
    expect(paymentMethodText(null)).toBe('Não informada (sai como "Outros")')
  })
})
