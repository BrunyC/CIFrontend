import { describe, expect, it } from 'vitest'
import { balanceScale, isHorizon } from './cash-flow'

describe('balanceScale', () => {
  it('só positivo: zero na base', () => {
    expect(balanceScale([0, 1200, 3500])).toEqual({ top: 5000, bottom: 0, zero: 1 })
  })

  it('só negativo: zero no topo', () => {
    expect(balanceScale([-300, -1500])).toEqual({ top: 0, bottom: 2000, zero: 0 })
  })

  it('misto: zero na proporção das duas partes', () => {
    expect(balanceScale([-1500, 3000])).toEqual({ top: 5000, bottom: 2000, zero: 5000 / 7000 })
  })

  it('sem movimento: escala mínima', () => {
    expect(balanceScale([0, 0])).toEqual({ top: 1, bottom: 0, zero: 1 })
  })
})

describe('isHorizon', () => {
  it('só os prazos oferecidos', () => {
    expect(isHorizon(30)).toBe(true)
    expect(isHorizon(45)).toBe(false)
  })
})
