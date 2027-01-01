import { describe, expect, it } from 'vitest'
import type { CnpjCompany } from '@/features/orders/orders-api'
import {
  applyCnpjToCompany,
  buildCompanyInput,
  confirmsCompanyName,
  deletionDateLabel,
  EMPTY_COMPANY,
  exportSizeLabel,
  isExportActive,
  whenLabel,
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
    productDefaults: {
      cfopInState: '5102',
      cfopOutOfState: '6102',
      csosn: '102',
      ibsCbsCst: '000',
      ibsCbsClassTrib: '000001',
    },
  },
  nfeLastNumber: 1531,
  certificate: null,
  automations: {
    purchases: { costUpdate: 'average', createPayables: true },
    stock: { alertDays: 7 },
    accountant: { email: null, monthlyXml: false },
    nfeNumbers: { autoVoid: false },
    channelCancel: { autoCancelInvoice: false },
    digest: { email: false, whatsapp: false, hour: 8 },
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

describe('exportação dos dados', () => {
  it('acompanha só enquanto está na fila ou sendo gerada', () => {
    expect(isExportActive({ status: 'queued' })).toBe(true)
    expect(isExportActive({ status: 'running' })).toBe(true)
    expect(isExportActive({ status: 'ready' })).toBe(false)
    expect(isExportActive({ status: 'failed' })).toBe(false)
    expect(isExportActive(undefined)).toBe(false)
  })

  it('data e hora em Brasília e tamanho legível', () => {
    expect(whenLabel('2026-12-15T17:30:00.000Z')).toBe('15/12/2026 às 14:30')
    expect(exportSizeLabel(300)).toBe('1 KB')
    expect(exportSizeLabel(850 * 1024)).toBe('850 KB')
    expect(exportSizeLabel(13_002_342)).toBe('12,4 MB')
  })
})

describe('applyCnpjToCompany', () => {
  const company: CnpjCompany = {
    document: '11222333000181',
    legalName: 'LOJA EXEMPLO LTDA',
    tradeName: 'Loja Exemplo',
    status: 'Ativa',
    active: true,
    stateRegistration: '110042490114',
    taxRegime: 'simples_nacional',
    phone: '1133334444',
    email: 'contato@exemplo.com.br',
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
  }

  it('usa a Receita na razão social, IE e regime; o resto só em branco', () => {
    const draft = applyCnpjToCompany({ ...EMPTY_COMPANY, name: 'Minha loja' }, company)
    expect(draft).toMatchObject({
      name: 'Minha loja',
      legalName: 'LOJA EXEMPLO LTDA',
      document: '11.222.333/0001-81',
      stateRegistration: '110042490114',
      taxRegime: 'simples_nacional',
      phone: '(11) 3333-4444',
      email: 'contato@exemplo.com.br',
    })
    expect(draft.address.street).toBe('Avenida Paulista')
  })

  it('sem nome da loja usa o nome fantasia; sem regime mantém o escolhido', () => {
    const draft = applyCnpjToCompany(
      { ...EMPTY_COMPANY, taxRegime: 'mei' },
      { ...company, taxRegime: null, stateRegistration: null },
    )
    expect(draft).toMatchObject({ name: 'Loja Exemplo', taxRegime: 'mei', stateRegistration: '' })
  })
})
