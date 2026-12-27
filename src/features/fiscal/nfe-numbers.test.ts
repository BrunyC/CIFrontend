import { describe, expect, it } from 'vitest'
import {
  formatRange,
  gapDeadline,
  hasPendingVoid,
  overdueGaps,
  rangeProblem,
  rangeSize,
} from './nfe-numbers'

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

describe('prazo para inutilizar', () => {
  const now = new Date('2027-01-07T12:00:00-03:00')
  const deadline = '2027-01-11T02:59:59.999Z'

  it('sem quebra ainda: sem prazo', () => {
    expect(gapDeadline({ deadline: null }, now)).toEqual({ kind: 'none' })
    expect(gapDeadline({}, now)).toEqual({ kind: 'none' })
  })

  it('perto do prazo, longe e vencido', () => {
    expect(gapDeadline({ deadline }, now)).toMatchObject({
      kind: 'soon',
      label: 'Inutilizar até 10/01/2027',
    })
    expect(gapDeadline({ deadline }, new Date('2026-12-20T12:00:00-03:00')).kind).toBe('open')
    const late = new Date('2027-01-11T00:00:00-03:00')
    expect(gapDeadline({ deadline }, late)).toMatchObject({
      kind: 'overdue',
      label: 'Prazo venceu em 10/01/2027',
    })
    expect(overdueGaps([{ gaps: [{ deadline }, { deadline: null }] }], late)).toBe(1)
  })
})
