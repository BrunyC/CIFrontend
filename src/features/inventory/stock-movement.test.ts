import { describe, expect, it } from 'vitest'
import { formatDelta, parseQuantity, previewMovement } from './stock-movement'

describe('previewMovement', () => {
  it('sem quantidade ainda não calcula nem mostra erro', () => {
    expect(previewMovement('entry', 5, null)).toEqual({ ok: false, error: null })
  })

  it('entrada soma', () => {
    expect(previewMovement('entry', 5, 3)).toEqual({ ok: true, onHand: 8, delta: 3 })
  })

  it('saída subtrai e pode zerar', () => {
    expect(previewMovement('exit', 5, 3)).toEqual({ ok: true, onHand: 2, delta: -3 })
    expect(previewMovement('exit', 5, 5)).toEqual({ ok: true, onHand: 0, delta: -5 })
  })

  it('saída maior que o saldo é recusada', () => {
    expect(previewMovement('exit', 5, 6)).toEqual({
      ok: false,
      error: 'Saída maior que o saldo: há 5 em estoque.',
    })
  })

  it('contagem define o saldo, inclusive zero', () => {
    expect(previewMovement('count', 10, 7)).toEqual({ ok: true, onHand: 7, delta: -3 })
    expect(previewMovement('count', 10, 0)).toEqual({ ok: true, onHand: 0, delta: -10 })
  })

  it('entrada e saída exigem pelo menos 1', () => {
    expect(previewMovement('entry', 0, 0)).toMatchObject({ ok: false })
    expect(previewMovement('exit', 3, 0)).toMatchObject({ ok: false })
  })

  it('recusa quantidade inválida ou acima do limite', () => {
    expect(previewMovement('entry', 0, Number.NaN)).toMatchObject({ ok: false })
    expect(previewMovement('entry', 0, 1_000_001)).toMatchObject({ ok: false })
  })
})

describe('parseQuantity', () => {
  it('lê inteiros, com ou sem separador de milhar', () => {
    expect(parseQuantity('12')).toBe(12)
    expect(parseQuantity(' 1.500 ')).toBe(1500)
    expect(parseQuantity('0')).toBe(0)
  })

  it('vazio é null e o resto é inválido', () => {
    expect(parseQuantity('')).toBeNull()
    expect(parseQuantity('1,5')).toBeNaN()
    expect(parseQuantity('-2')).toBeNaN()
    expect(parseQuantity('abc')).toBeNaN()
  })
})

it('formatDelta mostra o sinal', () => {
  expect(formatDelta(3)).toBe('+3')
  expect(formatDelta(-2)).toBe('-2')
  expect(formatDelta(0)).toBe('0')
  expect(formatDelta(1500)).toBe('+1.500')
})
