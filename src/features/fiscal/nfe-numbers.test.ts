import { describe, expect, it } from 'vitest'
import { formatRange, hasPendingVoid, rangeProblem, rangeSize } from './nfe-numbers'

describe('numeração da NF-e', () => {
  it('mostra um número ou a faixa', () => {
    expect(formatRange({ from: 7, to: 7 })).toBe('nº 7')
    expect(formatRange({ from: 11, to: 24 })).toBe('nº 11 a 24')
    expect(rangeSize({ from: 11, to: 24 })).toBe(14)
  })

  it('confere a faixa escolhida dentro da faixa sem nota', () => {
    const gap = { from: 10, to: 20 }
    expect(rangeProblem({ from: 10, to: 20 }, gap)).toBeNull()
    expect(rangeProblem({ from: 12, to: 12 }, gap)).toBeNull()
    expect(rangeProblem({ from: 15, to: 12 }, gap)).toMatch('menor ou igual')
    expect(rangeProblem({ from: 9, to: 12 }, gap)).toBe('Escolha números entre 10 e 20.')
    expect(rangeProblem({ from: 12, to: 21 }, gap)).toBe('Escolha números entre 10 e 20.')
    expect(rangeProblem({ from: Number.NaN, to: 12 }, gap)).toBe('Informe os dois números.')
  })

  it('acompanha enquanto alguma inutilização espera a SEFAZ', () => {
    expect(hasPendingVoid(undefined)).toBe(false)
    expect(hasPendingVoid([{ status: 'voided' }, { status: 'refused' }])).toBe(false)
    expect(hasPendingVoid([{ status: 'voided' }, { status: 'processing' }])).toBe(true)
  })
})
