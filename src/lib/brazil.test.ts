import { describe, expect, it } from 'vitest'
import {
  cleanDocument,
  documentError,
  formatDocument,
  formatZipCode,
  isValidCnpj,
  isValidCpf,
} from './brazil'

describe('CPF e CNPJ', () => {
  it('confere o dígito verificador', () => {
    expect(isValidCpf('52998224725')).toBe(true)
    expect(isValidCpf('52998224724')).toBe(false)
    expect(isValidCpf('11111111111')).toBe(false)
    expect(isValidCnpj('11222333000181')).toBe(true)
    expect(isValidCnpj('11222333000180')).toBe(false)
  })

  it('aceita o CNPJ alfanumérico', () => {
    expect(isValidCnpj('12ABC34501DE35')).toBe(true)
    expect(isValidCnpj('12ABC34501DE36')).toBe(false)
    expect(cleanDocument('12.abc.345/01de-35')).toBe('12ABC34501DE35')
  })

  it('mensagens de erro', () => {
    expect(documentError('')).toBeNull()
    expect(documentError('529.982.247-25')).toBeNull()
    expect(documentError('529.982.247-24')).toMatch(/CPF inválido/)
    expect(documentError('11.222.333/0001-80')).toMatch(/CNPJ inválido/)
    expect(documentError('1234')).toMatch(/11 dígitos/)
  })

  it('formata', () => {
    expect(formatDocument('52998224725')).toBe('529.982.247-25')
    expect(formatDocument('11222333000181')).toBe('11.222.333/0001-81')
    expect(formatDocument('12ABC34501DE35')).toBe('12.ABC.345/01DE-35')
  })
})

describe('formatZipCode', () => {
  it('põe o hífen em 8 dígitos', () => {
    expect(formatZipCode('01310100')).toBe('01310-100')
    expect(formatZipCode('0131')).toBe('0131')
  })
})
