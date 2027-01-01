import { describe, expect, it } from 'vitest'
import { buildFiscalInput, DEFAULT_FISCAL, toFiscalDraft, type FiscalErrors } from './nfe-settings'

describe('nfe-settings', () => {
  it('ida e volta: padrões salvos viram o mesmo corpo da API', () => {
    const saved = {
      series: 2,
      nextNumber: 1532,
      operationNature: 'Venda de mercadoria',
      additionalInfo: 'Linha 1\nLinha 2',
      productDefaults: {
        cfopInState: '5405',
        cfopOutOfState: '6404',
        csosn: '500' as const,
        ibsCbsCst: '000',
        ibsCbsClassTrib: '000001',
      },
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
        ...toFiscalDraft(DEFAULT_FISCAL),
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

  it('confere o padrão fiscal dos produtos', () => {
    const errors: FiscalErrors = {}
    const input = buildFiscalInput(
      {
        ...toFiscalDraft(DEFAULT_FISCAL),
        cfopInState: '6102',
        cfopOutOfState: '6.102',
        ibsCbsCst: '000',
        ibsCbsClassTrib: '200001',
      },
      errors,
    )
    expect(input.productDefaults.cfopOutOfState).toBe('6102')
    expect(Object.keys(errors).sort()).toEqual(['cfopInState', 'ibsCbsClassTrib'])
  })
})
