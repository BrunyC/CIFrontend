import { describe, expect, it } from 'vitest'
import { buildFiscalInput, DEFAULT_FISCAL, toFiscalDraft, type FiscalErrors } from './nfe-settings'

describe('nfe-settings', () => {
  it('ida e volta: padrões salvos viram o mesmo corpo da API', () => {
    const saved = {
      series: 2,
      nextNumber: 1532,
      operationNature: 'Venda de mercadoria',
      additionalInfo: 'Linha 1\nLinha 2',
    }
    const errors: FiscalErrors = {}
    expect(buildFiscalInput(toFiscalDraft(saved), errors)).toEqual(saved)
    expect(errors).toEqual({})
  })

  it('padroniza a natureza; texto vazio apaga as informações', () => {
    const errors: FiscalErrors = {}
    expect(
      buildFiscalInput(
        {
          ...toFiscalDraft(DEFAULT_FISCAL),
          operationNature: '  Venda   de produção ',
          additionalInfo: '  ',
        },
        errors,
      ),
    ).toMatchObject({ operationNature: 'Venda de produção', additionalInfo: null })
    expect(errors).toEqual({})
  })

  it('marca os campos inválidos', () => {
    const errors: FiscalErrors = {}
    buildFiscalInput(
      {
        series: '1000',
        nextNumber: '0',
        operationNature: ' ',
        additionalInfo: 'x'.repeat(2001),
      },
      errors,
    )
    expect(Object.keys(errors).sort()).toEqual([
      'additionalInfo',
      'nextNumber',
      'operationNature',
      'series',
    ])
  })
})
