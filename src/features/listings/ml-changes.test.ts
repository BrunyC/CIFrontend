import { describe, expect, it } from 'vitest'
import { hasMlChange, listingChangedOnMl, mlChangeLines } from './ml-changes'

const at = '2026-12-10T12:00:00.000Z'

describe('mlChangeLines', () => {
  it('descreve situação e preço trocados no ML', () => {
    const lines = mlChangeLines({
      price: { sent: 990, ml: 1250 },
      status: { before: 'active', ml: 'closed', reasons: ['deleted'] },
      at,
    })
    expect(lines[0]).toBe(
      'Situação: Encerrado no Mercado Livre (era ativo): excluído no Mercado Livre',
    )
    expect(lines[1]).toMatch(/^Preço: R\$\s12,50 no Mercado Livre \(enviado: R\$\s9,90\)$/)
  })

  it('motivos desconhecidos não aparecem', () => {
    expect(
      mlChangeLines({
        price: null,
        status: { before: 'active', ml: 'paused', reasons: ['algo_novo'] },
        at,
      }),
    ).toEqual(['Situação: Pausado no Mercado Livre (era ativo)'])
  })

  it('sem alteração não descreve nada', () => {
    expect(mlChangeLines(null)).toEqual([])
  })
})

describe('listingChangedOnMl', () => {
  it('basta um item com alteração pendente', () => {
    expect(hasMlChange({ price: null, status: null, at })).toBe(false)
    expect(
      listingChangedOnMl([
        { externalChange: null },
        { externalChange: { price: { sent: 1, ml: 2 }, status: null, at } },
      ]),
    ).toBe(true)
    expect(listingChangedOnMl([{}])).toBe(false)
  })
})
