import { describe, expect, it } from 'vitest'
import type { StockCheckStatusView } from '@/features/listings/listings-api'
import { shouldAutoStart, STOCK_CHECK_STALE_MS, stockCheckPercent } from './stock-check'

const NOW = new Date('2026-12-11T12:00:00Z').getTime()

function view(overrides: Partial<StockCheckStatusView> = {}): StockCheckStatusView {
  return {
    status: 'done',
    startedAt: null,
    finishedAt: null,
    processed: 0,
    total: 0,
    error: null,
    result: null,
    ...overrides,
  }
}

function resultAt(ms: number): StockCheckStatusView['result'] {
  return {
    checkedAt: new Date(ms).toISOString(),
    summary: { ok: 0, divergent: 0, fulfillment: 0, unavailable: 0 },
    items: [],
  }
}

describe('shouldAutoStart', () => {
  it('sem resultado: começa', () => {
    expect(shouldAutoStart(view({ status: 'idle' }), NOW)).toBe(true)
  })

  it('rodando: só acompanha', () => {
    expect(shouldAutoStart(view({ status: 'running' }), NOW)).toBe(false)
  })

  it('resultado recente: mostra o que tem', () => {
    expect(shouldAutoStart(view({ result: resultAt(NOW - 60_000) }), NOW)).toBe(false)
  })

  it('resultado antigo: refaz', () => {
    expect(shouldAutoStart(view({ result: resultAt(NOW - STOCK_CHECK_STALE_MS - 1) }), NOW)).toBe(
      true,
    )
  })

  it('interrompida com resultado antigo: refaz', () => {
    expect(
      shouldAutoStart(
        view({ status: 'interrupted', result: resultAt(NOW - 2 * STOCK_CHECK_STALE_MS) }),
        NOW,
      ),
    ).toBe(true)
  })
})

describe('stockCheckPercent', () => {
  it('sem total: 0', () => {
    expect(stockCheckPercent({ processed: 0, total: 0 })).toBe(0)
  })

  it('arredonda e limita a 100', () => {
    expect(stockCheckPercent({ processed: 1, total: 3 })).toBe(33)
    expect(stockCheckPercent({ processed: 5, total: 4 })).toBe(100)
  })
})
