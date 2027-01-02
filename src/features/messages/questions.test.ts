import { describe, expect, it } from 'vitest'
import { ANSWER_MAX_LENGTH, answerProblem, staleLabel, waitTone } from './questions'

describe('waitTone', () => {
  const now = new Date('2026-12-14T12:00:00Z')

  it('menos de 1 h: ok', () => {
    expect(waitTone('2026-12-14T11:30:00Z', now)).toBe('ok')
  })

  it('de 1 h a 24 h: demorando', () => {
    expect(waitTone('2026-12-14T11:00:00Z', now)).toBe('soon')
    expect(waitTone('2026-12-13T12:30:00Z', now)).toBe('soon')
  })

  it('24 h ou mais: atrasada', () => {
    expect(waitTone('2026-12-13T12:00:00Z', now)).toBe('late')
  })
})

describe('answerProblem', () => {
  it('resposta normal passa', () => {
    expect(answerProblem('Olá! Temos sim, pode comprar.')).toBeNull()
  })

  it('vazia ou só espaços', () => {
    expect(answerProblem('   ')).toBe('Escreva a resposta')
  })

  it('acima do limite', () => {
    expect(answerProblem('a'.repeat(ANSWER_MAX_LENGTH + 1))).toMatch(/no máximo/)
  })

  it('avisa sobre e-mail e links', () => {
    expect(answerProblem('Fale em loja@exemplo.com')).toMatch(/e-mail/)
    expect(answerProblem('Veja www.exemplo.com')).toMatch(/links/)
    expect(answerProblem('Veja https://exemplo.com')).toMatch(/links/)
  })
})

describe('pergunta parada', () => {
  const now = new Date('2027-01-02T12:00:00Z')

  it('sem selo antes de 1 h', () => {
    expect(staleLabel('2027-01-02T11:30:00Z', now)).toBeNull()
  })

  it('horas e depois dias', () => {
    expect(staleLabel('2027-01-02T09:00:00Z', now)).toBe('Parada há 3 h')
    expect(staleLabel('2027-01-01T11:00:00Z', now)).toBe('Parada há 1 dia')
    expect(staleLabel('2026-12-30T12:00:00Z', now)).toBe('Parada há 3 dias')
  })
})
