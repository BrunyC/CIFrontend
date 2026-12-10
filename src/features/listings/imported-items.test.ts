import { describe, expect, it } from 'vitest'
import { importSummary, mlStatusLabel, stockDiffers } from './imported-items'
import type { ImportStatus } from './imported-items-api'

const status: ImportStatus = {
  mlUserId: '1',
  status: 'done',
  startedAt: '2026-12-10T20:41:37Z',
  finishedAt: '2026-12-10T20:41:38Z',
  read: 1,
  skipped: 4,
  counts: { linked: 1, no_sku: 0, sku_not_found: 0, variations: 0 },
  error: null,
}

describe('anúncios importados', () => {
  it('resumo da importação', () => {
    expect(importSummary(status)).toBe(
      '1 anúncio importado · 1 vinculado · 4 já eram da plataforma',
    )
    expect(
      importSummary({
        ...status,
        skipped: 0,
        counts: { linked: 2, no_sku: 1, sku_not_found: 3, variations: 0 },
      }),
    ).toBe('6 anúncios importados · 2 vinculados')
    expect(importSummary({ ...status, status: 'running', read: 0 })).toBe(
      'Lendo anúncios no Mercado Livre…',
    )
    expect(importSummary({ ...status, status: 'running', read: 40 })).toBe(
      'Lendo anúncios no Mercado Livre: 40 lidos…',
    )
    expect(importSummary({ ...status, status: 'failed', error: 'ML fora do ar' })).toBe(
      'A importação falhou: ML fora do ar',
    )
  })

  it('situação no ML e estoque diferente', () => {
    expect(mlStatusLabel('paused')).toBe('Pausado')
    expect(mlStatusLabel('xyz')).toBe('xyz')
    expect(stockDiffers({ available: 19, mlQuantity: 4 })).toBe(true)
    expect(stockDiffers({ available: 4, mlQuantity: 4 })).toBe(false)
    expect(stockDiffers({ available: null, mlQuantity: 4 })).toBe(false)
  })
})
