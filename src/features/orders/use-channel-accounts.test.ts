import { describe, expect, it } from 'vitest'
import { channelFilterOptions, MELI_ACCOUNT_PREFIX } from './use-channel-accounts'

describe('channelFilterOptions', () => {
  it('com uma conta do ML só mostra os canais', () => {
    const options = channelFilterOptions({ meli: [{ id: '111', nickname: 'LOJA_A' }] })
    expect(options.some((o) => o.value.startsWith(MELI_ACCOUNT_PREFIX))).toBe(false)
    expect(options.find((o) => o.value === 'mercadolivre')?.label).toBe('Mercado Livre')
  })

  it('com mais de uma conta, cada conta vira uma opção abaixo do Mercado Livre', () => {
    const options = channelFilterOptions({
      meli: [
        { id: '111', nickname: 'LOJA_A' },
        { id: '222', nickname: 'LOJA_B' },
      ],
    })
    const at = options.findIndex((o) => o.value === 'mercadolivre')
    expect(options.slice(at, at + 3)).toEqual([
      { value: 'mercadolivre', label: 'Mercado Livre (todas as contas)' },
      { value: 'ml:111', label: 'Mercado Livre · LOJA_A' },
      { value: 'ml:222', label: 'Mercado Livre · LOJA_B' },
    ])
  })
})
