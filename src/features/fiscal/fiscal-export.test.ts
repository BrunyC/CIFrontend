import { describe, expect, it } from 'vitest'
import { defaultExportMonth, exportMonths } from './fiscal-export'

describe('exportMonths', () => {
  it('do mês atual para trás, com o atual em andamento', () => {
    const months = exportMonths(new Date('2026-12-14T12:00:00Z'), 3)
    expect(months).toEqual([
      { value: '2026-12', label: 'Dezembro de 2026 (em andamento)' },
      { value: '2026-11', label: 'Novembro de 2026' },
      { value: '2026-10', label: 'Outubro de 2026' },
    ])
  })

  it('vira o ano', () => {
    expect(exportMonths(new Date('2027-01-10T12:00:00Z'), 2).map((m) => m.value)).toEqual([
      '2027-01',
      '2026-12',
    ])
  })

  it('usa o horário de Brasília (1º/1 às 01h UTC ainda é dezembro)', () => {
    expect(exportMonths(new Date('2027-01-01T01:00:00Z'), 1)[0].value).toBe('2026-12')
  })

  it('padrão: mês passado', () => {
    expect(defaultExportMonth(new Date('2026-12-14T12:00:00Z'))).toBe('2026-11')
    expect(defaultExportMonth(new Date('2027-01-05T12:00:00Z'))).toBe('2026-12')
  })
})
