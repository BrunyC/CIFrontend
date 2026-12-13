import { describe, expect, it } from 'vitest'
import type { ReturnableItem } from './nfe-api'
import {
  fullSelection,
  isFullReturn,
  missingCfop,
  selectedItems,
  selectionValue,
} from './return-invoice'

const item = (position: number, patch: Partial<ReturnableItem> = {}): ReturnableItem => ({
  position,
  sku: `SKU-${position}`,
  description: `Produto ${position}`,
  unit: 'UN',
  quantity: 3,
  unitPrice: 1000,
  saleCfop: '6102',
  returnCfop: '2202',
  ...patch,
})

const items = [item(1), item(2, { quantity: 1, unitPrice: 2500 })]

describe('escolha da devolução', () => {
  it('começa com tudo voltando', () => {
    const all = fullSelection(items)
    expect(all).toEqual({ 1: 3, 2: 1 })
    expect(isFullReturn(items, all)).toBe(true)
    expect(selectionValue(items, all)).toBe(5500)
  })

  it('parcial: só o que tem quantidade válida', () => {
    const partial = { 1: 1, 2: 0 }
    expect(selectedItems(items, partial)).toEqual([{ position: 1, quantity: 1 }])
    expect(isFullReturn(items, partial)).toBe(false)
    expect(selectionValue(items, partial)).toBe(1000)
    expect(selectedItems(items, { 1: 4, 2: 1.5 })).toEqual([])
  })

  it('aponta item escolhido sem CFOP de devolução', () => {
    const odd = [item(1, { returnCfop: null, saleCfop: '5949' }), item(2)]
    expect(missingCfop(odd, { 1: 1, 2: 0 }).map((i) => i.position)).toEqual([1])
    expect(missingCfop(odd, { 1: 0, 2: 1 })).toEqual([])
  })
})
