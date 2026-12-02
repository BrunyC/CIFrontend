import { describe, expect, it } from 'vitest'
import { formatDecimalInput, parseDecimalInput } from './number'

describe('number', () => {
  it.each([
    ['0,45', 0.45],
    ['1.250,5', 1250.5],
    ['12', 12],
    ['3.5', 3.5],
    ['', null],
  ])('lê "%s"', (input, expected) => {
    expect(parseDecimalInput(input)).toBe(expected)
  })

  it.each(['abc', '1,2,3', '-1'])('recusa "%s"', (input) => {
    expect(parseDecimalInput(input)).toBeUndefined()
  })

  it('formata sem zeros à direita', () => {
    expect(formatDecimalInput(0.45)).toBe('0,45')
    expect(formatDecimalInput(2)).toBe('2')
    expect(formatDecimalInput(null)).toBe('')
  })
})
