import { describe, expect, it } from 'vitest'
import {
  buildCompanyInput,
  buildFiscalInput,
  DEFAULT_FISCAL,
  EMPTY_COMPANY,
  formatPhone,
  toCompanyDraft,
  toFiscalDraft,
} from './company'
import type { CompanyProfile } from './company-api'

const saved: CompanyProfile = {
  id: 't1',
  name: 'Loja',
  legalName: 'Loja Ltda',
  document: '11222333000181',
  stateRegistration: 'ISENTO',
  taxRegime: 'simples_nacional',
  phone: '11987654321',
  email: 'contato@loja.com',
  address: {
    zipCode: '01310100',
    street: 'Avenida Paulista',
    number: '1000',
    complement: null,
    district: 'Bela Vista',
    city: 'São Paulo',
    state: 'SP',
    cityCode: '3550308',
  },
  fiscal: {
    series: 2,
    nextNumber: 1532,
    operationNature: 'Venda de mercadoria',
    cfopInState: '5405',
    cfopOutOfState: '6108',
    csosn: '500',
    additionalInfo: 'Linha 1\nLinha 2',
  },
}

describe('company', () => {
  it('formata o telefone com DDD', () => {
    expect(formatPhone('11987654321')).toBe('(11) 98765-4321')
    expect(formatPhone('1134567890')).toBe('(11) 3456-7890')
    expect(formatPhone('123')).toBe('123')
  })

  it('ida e volta: dados salvos viram o mesmo corpo da API', () => {
    const errors = {}
    const input = buildCompanyInput(toCompanyDraft(saved), errors)
    expect(errors).toEqual({})
    expect({ id: saved.id, ...input }).toEqual(saved)
  })

  it('campos vazios vão como null (apagam)', () => {
    const errors = {}
    expect(buildCompanyInput({ ...EMPTY_COMPANY, name: 'Loja' }, errors)).toEqual({
      name: 'Loja',
      legalName: null,
      document: null,
      stateRegistration: null,
      taxRegime: null,
      phone: null,
      email: null,
      address: null,
      fiscal: DEFAULT_FISCAL,
    })
    expect(errors).toEqual({})
  })

  it('marca os campos inválidos', () => {
    const errors: Record<string, string> = {}
    buildCompanyInput(
      {
        ...EMPTY_COMPANY,
        name: ' ',
        legalName: 'x'.repeat(61),
        document: '11.222.333/0001-82',
        stateRegistration: '12AB',
        phone: '98765-4321',
        email: 'ruim',
        address: { ...EMPTY_COMPANY.address, zipCode: '01310-100' },
      },
      errors,
    )
    expect(Object.keys(errors).sort()).toEqual([
      'address.city',
      'address.district',
      'address.number',
      'address.state',
      'address.street',
      'document',
      'email',
      'legalName',
      'name',
      'phone',
      'stateRegistration',
    ])
  })

  it('regra fiscal: padroniza CFOP e natureza', () => {
    const errors = {}
    expect(
      buildFiscalInput(
        {
          ...toFiscalDraft(DEFAULT_FISCAL),
          cfopInState: '5.405',
          operationNature: '  Venda   de produção ',
          additionalInfo: '  ',
        },
        errors,
      ),
    ).toMatchObject({
      cfopInState: '5405',
      operationNature: 'Venda de produção',
      additionalInfo: null,
    })
    expect(errors).toEqual({})
  })

  it('regra fiscal: marca os campos inválidos', () => {
    const errors: Record<string, string> = {}
    buildFiscalInput(
      {
        ...toFiscalDraft(DEFAULT_FISCAL),
        series: '1000',
        nextNumber: '0',
        operationNature: ' ',
        cfopInState: '6102',
        cfopOutOfState: '5102',
        additionalInfo: 'x'.repeat(2001),
      },
      errors,
    )
    expect(Object.keys(errors).sort()).toEqual([
      'fiscal.additionalInfo',
      'fiscal.cfopInState',
      'fiscal.cfopOutOfState',
      'fiscal.nextNumber',
      'fiscal.operationNature',
      'fiscal.series',
    ])
  })
})
