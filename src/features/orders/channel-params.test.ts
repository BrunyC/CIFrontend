import { describe, expect, it } from 'vitest'
import { channelFromParams, channelParamsFor } from './channel-params'

describe('channelFromParams', () => {
  it('lê canal e conta do Mercado Livre', () => {
    expect(channelFromParams(new URLSearchParams('canal=mercadolivre&conta=123'))).toEqual({
      channel: 'mercadolivre',
      account: '123',
    })
  })

  it('ignora canal fora dos filtros e conta fora do ML', () => {
    expect(channelFromParams(new URLSearchParams('canal=erp'))).toEqual({
      channel: undefined,
      account: undefined,
    })
    expect(channelFromParams(new URLSearchParams('canal=nuvemshop&conta=123'))).toEqual({
      channel: 'nuvemshop',
      account: undefined,
    })
  })
})

describe('channelParamsFor', () => {
  it('conta do ML vira canal + conta; "todos" apaga os dois', () => {
    expect(channelParamsFor('ml:987')).toEqual({ canal: 'mercadolivre', conta: '987' })
    expect(channelParamsFor('nuvemshop')).toEqual({ canal: 'nuvemshop', conta: null })
    expect(channelParamsFor('todos')).toEqual({ canal: null, conta: null })
  })
})
