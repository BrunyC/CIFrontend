import { describe, expect, it } from 'vitest'
import { ApiError } from '@/lib/api'
import {
  isReadyRow,
  itemCountLabel,
  itemStatusLabel,
  itemUrl,
  publishFailureOf,
} from './publication'

describe('isReadyRow', () => {
  const readiness = (ready: boolean) => ({ ready, blockers: [], warnings: [] })

  it('usa a situação verificada agora', () => {
    expect(isReadyRow({ status: 'draft', readiness: readiness(true), ready: false })).toBe(true)
    expect(isReadyRow({ status: 'draft', readiness: readiness(false), ready: true })).toBe(false)
  })

  it('sem verificação usa a última conhecida', () => {
    expect(isReadyRow({ status: 'draft', readiness: null, ready: true })).toBe(true)
  })

  it('publicado não entra', () => {
    expect(isReadyRow({ status: 'active', readiness: null, ready: true })).toBe(false)
  })
})

describe('publishFailureOf', () => {
  it('lê a mensagem e os motivos do ML', () => {
    const err = new ApiError(422, 'O Mercado Livre recusou o anúncio', {
      message: 'O Mercado Livre recusou o anúncio',
      causes: ['The attributes [BRAND] are required', 7],
    })
    expect(publishFailureOf(err)).toEqual({
      message: 'O Mercado Livre recusou o anúncio',
      causes: ['The attributes [BRAND] are required'],
    })
  })

  it('erro sem motivos', () => {
    const err = new ApiError(400, 'Sem estoque', { message: 'Sem estoque' })
    expect(publishFailureOf(err)).toEqual({ message: 'Sem estoque', causes: [] })
  })

  it('erro desconhecido', () => {
    expect(publishFailureOf(new Error('x')).causes).toEqual([])
  })
})

describe('itemUrl', () => {
  it('usa o permalink quando vem', () => {
    expect(itemUrl({ mlItemId: 'MLB1', permalink: 'https://x/y' })).toBe('https://x/y')
  })

  it('monta o endereço pelo id', () => {
    expect(itemUrl({ mlItemId: 'MLB5668388393', permalink: null })).toBe(
      'https://produto.mercadolivre.com.br/MLB-5668388393',
    )
  })
})

describe('rótulos', () => {
  it('situação do item', () => {
    expect(itemStatusLabel('under_review')).toBe('Em revisão')
    expect(itemStatusLabel('outro')).toBe('outro')
  })

  it('quantidade de anúncios', () => {
    expect(itemCountLabel(1)).toBe('1 anúncio')
    expect(itemCountLabel(3)).toBe('3 anúncios')
  })
})
