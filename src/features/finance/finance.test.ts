import { describe, expect, it } from 'vitest'
import {
  brazilDay,
  feesOf,
  marginShare,
  netShare,
  periodRange,
  refundedNote,
  releaseIn,
} from './finance'

// 01:30 UTC de 10/12 ainda é 09/12 em Brasília.
const now = new Date('2026-12-10T01:30:00Z')

describe('finance', () => {
  it('dia no horário de Brasília', () => {
    expect(brazilDay(now)).toBe('2026-12-09')
  })

  it('períodos prontos', () => {
    expect(periodRange('7d', now)).toEqual({ from: '2026-12-03', to: '2026-12-09' })
    expect(periodRange('30d', now)).toEqual({ from: '2026-11-10', to: '2026-12-09' })
    expect(periodRange('90d', now)).toEqual({ from: '2026-09-11', to: '2026-12-09' })
    expect(periodRange('mes', now)).toEqual({ from: '2026-12-01', to: '2026-12-09' })
    expect(periodRange('mes-anterior', now)).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(periodRange('mes-anterior', new Date('2027-01-15T12:00:00Z'))).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    })
  })

  it('tarifas, parte líquida e prazo de liberação', () => {
    expect(feesOf({ saleFee: 459, other: 116 })).toBe(575)
    expect(netShare({ gross: 5489, net: 2816 })).toBe(51)
    expect(netShare({ gross: 0, net: 0 })).toBeNull()
    expect(marginShare({ gross: 5489, net: 2816, cost: 1500 })).toBe(24)
    expect(marginShare({ gross: 5000, net: 2000, cost: 3000 })).toBe(-20)
    expect(marginShare({ gross: 0, net: 0, cost: 0 })).toBeNull()
    expect(refundedNote(0)).toBe('')
    expect(refundedNote(2000)).toMatch(/^ · R\$\s20,00 estornado$/)
    expect(releaseIn('2026-12-09T20:00:00Z', now)).toBe('Hoje')
    expect(releaseIn('2026-12-08T20:00:00Z', now)).toBe('Atrasado')
    expect(releaseIn('2026-12-10T20:00:00Z', now)).toBe('Amanhã')
    expect(releaseIn('2027-01-05T21:47:43Z', now)).toBe('em 27 dias')
  })
})
