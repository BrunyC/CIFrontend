import { describe, expect, it } from 'vitest'
import {
  buildCompanyInput,
  confirmsCompanyName,
  deletionDateLabel,
  EMPTY_COMPANY,
  formatPhone,
  toCompanyDraft,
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
    additionalInfo: 'Linha 1\nLinha 2',
  },
  nfeLastNumber: 1531,
  certificate: null,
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
    // Os padrões da nota são editados na tela Nota fiscal: o formulário da empresa não os envia.
    expect(input).not.toHaveProperty('fiscal')
    expect({ ...saved, ...input }).toEqual(saved)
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
})

describe('confirmsCompanyName', () => {
  it('aceita o nome sem diferença de maiúsculas e espaços', () => {
    expect(confirmsCompanyName('  loja   TESTES ', 'Loja Testes')).toBe(true)
  })

  it('recusa outro nome ou vazio', () => {
    expect(confirmsCompanyName('Loja Teste', 'Loja Testes')).toBe(false)
    expect(confirmsCompanyName('', '')).toBe(false)
  })
})

describe('deletionDateLabel', () => {
  it('mostra a data em Brasília', () => {
    expect(deletionDateLabel('2027-01-14T02:00:00.000Z')).toBe('13/01/2027')
  })
})
