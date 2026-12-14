import { describe, expect, it } from 'vitest'
import type { ReturnableItem, ReturnInvoiceView, ReturnOverview } from './nfe-api'
import {
  availableItems,
  canRequestReturn,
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
  sold: 3,
  returned: 0,
  unitPrice: 1000,
  saleCfop: '6102',
  returnCfop: '2202',
  ...patch,
})

const items = [item(1), item(2, { quantity: 1, sold: 1, unitPrice: 2500 })]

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

describe('mais de uma devolução', () => {
  const partly = [
    item(1, { quantity: 1, returned: 2 }),
    item(2, { quantity: 0, sold: 1, returned: 1 }),
  ]
  const overview = (patch: Partial<ReturnOverview> = {}): ReturnOverview => ({
    returns: [],
    invoice: null,
    check: { allowed: true, message: null },
    items: partly,
    ...patch,
  })
  const latest = (status: ReturnInvoiceView['status']) =>
    ({ status, sequence: 1 }) as ReturnInvoiceView

  it('só oferece o que ainda não voltou', () => {
    expect(availableItems(partly).map((i) => i.position)).toEqual([1])
    expect(fullSelection(availableItems(partly))).toEqual({ 1: 1 })
  })

  it('pede mais uma enquanto sobra algo e nenhuma está emitindo', () => {
    expect(canRequestReturn(overview())).toBe(true)
    expect(canRequestReturn(overview({ invoice: latest('authorized') }))).toBe(true)
    expect(canRequestReturn(overview({ invoice: latest('rejected') }))).toBe(true)
    expect(canRequestReturn(overview({ invoice: latest('processing') }))).toBe(false)
    expect(canRequestReturn(overview({ items: [partly[1]] }))).toBe(false)
    expect(canRequestReturn(overview({ check: { allowed: false, message: 'Tudo voltou' } }))).toBe(
      false,
    )
  })
})
