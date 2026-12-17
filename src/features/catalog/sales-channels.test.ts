import { describe, expect, it } from 'vitest'
import { NO_SALES_CHANNELS, submitLabel, toggleNuvemshopStore } from './sales-channels'

describe('canais de venda do produto novo', () => {
  it('o botão diz que vai anunciar quando há canal marcado', () => {
    expect(submitLabel(NO_SALES_CHANNELS)).toBe('Cadastrar')
    expect(submitLabel({ ...NO_SALES_CHANNELS, meli: true })).toBe('Cadastrar e anunciar')
    expect(submitLabel({ meli: false, nuvemshopStoreIds: ['1'] })).toBe('Cadastrar e anunciar')
  })

  it('marca e desmarca lojas sem repetir', () => {
    const one = toggleNuvemshopStore(NO_SALES_CHANNELS, '1', true)
    expect(toggleNuvemshopStore(one, '1', true).nuvemshopStoreIds).toEqual(['1'])
    const two = toggleNuvemshopStore(one, '2', true)
    expect(two.nuvemshopStoreIds).toEqual(['1', '2'])
    expect(toggleNuvemshopStore(two, '1', false).nuvemshopStoreIds).toEqual(['2'])
  })
})
