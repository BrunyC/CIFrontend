import { describe, expect, it } from 'vitest'
import type { OrderDetail } from './orders-api'
import {
  addressLines,
  buildRecipient,
  EMPTY_ADDRESS,
  EMPTY_RECIPIENT,
  toRecipientDraft,
  type RecipientDraft,
  type RecipientErrors,
} from './recipient'

const paulista = {
  zipCode: '01310-100',
  street: ' Avenida  Paulista ',
  number: '1000',
  complement: '',
  district: 'Bela Vista',
  city: 'São Paulo',
  state: 'SP',
  cityCode: '3550308',
}

const draft = (over: Partial<RecipientDraft> = {}): RecipientDraft => ({
  ...EMPTY_RECIPIENT,
  customer: { ...EMPTY_RECIPIENT.customer, name: 'Maria' },
  ...over,
})

const build = (d: RecipientDraft) => {
  const errors: RecipientErrors = {}
  return { input: buildRecipient(d, errors), errors }
}

describe('buildRecipient', () => {
  it('sem endereço', () => {
    expect(build(draft())).toEqual({
      input: { customer: { name: 'Maria' }, shippingAddress: null, billingAddress: null },
      errors: {},
    })
  })

  it('monta o endereço de entrega', () => {
    const { input, errors } = build(
      draft({
        customer: { ...draft().customer, document: '12.abc.345/01de-35' },
        shipping: paulista,
      }),
    )
    expect(errors).toEqual({})
    expect(input.customer.document).toBe('12ABC34501DE35')
    expect(input.shippingAddress).toEqual({
      zipCode: '01310100',
      street: 'Avenida Paulista',
      number: '1000',
      complement: null,
      district: 'Bela Vista',
      city: 'São Paulo',
      state: 'SP',
      cityCode: '3550308',
    })
  })

  it('aponta o que falta no endereço', () => {
    const { errors } = build(draft({ shipping: { ...EMPTY_ADDRESS, zipCode: '0131' } }))
    expect(errors).toEqual({
      'shipping.zipCode': 'CEP com 8 dígitos',
      'shipping.street': 'Informe a rua',
      'shipping.number': 'Informe o número (ou S/N)',
      'shipping.district': 'Informe o bairro',
      'shipping.city': 'Informe a cidade',
      'shipping.state': 'Escolha a UF',
    })
  })

  it('faturamento só quando marcado', () => {
    expect(build(draft({ billing: paulista })).input.billingAddress).toBeNull()
    expect(build(draft({ billingDifferent: true })).errors).toEqual({
      'billing.zipCode': 'Preencha o endereço de faturamento',
    })
    expect(
      build(draft({ billingDifferent: true, billing: paulista })).input.billingAddress?.city,
    ).toBe('São Paulo')
  })

  it('confere o CPF', () => {
    expect(
      build(draft({ customer: { ...draft().customer, document: '529.982.247-24' } })).errors,
    ).toEqual({ 'customer.document': 'CPF inválido: confira os dígitos' })
  })
})

describe('toRecipientDraft e addressLines', () => {
  const address = {
    zipCode: '01310100',
    street: 'Avenida Paulista',
    number: 'S/N',
    complement: 'Sala 4',
    district: 'Bela Vista',
    city: 'São Paulo',
    state: 'SP' as const,
    cityCode: '3550308',
  }

  it('volta para o rascunho formatado', () => {
    const order = {
      customer: { name: 'Maria', phone: null, email: null, document: '52998224725' },
      shippingAddress: address,
      billingAddress: null,
    } as unknown as OrderDetail
    const d = toRecipientDraft(order)
    expect(d.customer.document).toBe('529.982.247-25')
    expect(d.shipping.zipCode).toBe('01310-100')
    expect(d.billingDifferent).toBe(false)
    // Ida e volta sem mudar nada.
    expect(build(d).input.shippingAddress).toEqual(address)
  })

  it('linhas do endereço', () => {
    expect(addressLines(address)).toEqual([
      'Avenida Paulista, S/N - Sala 4',
      'Bela Vista - São Paulo/SP - 01310-100',
    ])
  })
})
