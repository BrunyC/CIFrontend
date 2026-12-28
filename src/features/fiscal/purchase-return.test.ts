import { describe, expect, it } from 'vitest'
import {
  choiceErrors,
  hasProcessing,
  purchaseCancelState,
  initialChoices,
  parseQuantity,
  retryInput,
  selectable,
  taxNotes,
  toInput,
  type ItemChoice,
} from './purchase-return'
import type { PurchaseReturnableItem, PurchaseReturnView } from './purchase-return-api'

const item = (over: Partial<PurchaseReturnableItem> = {}): PurchaseReturnableItem => ({
  position: 1,
  code: 'F-1',
  description: 'Caneca',
  unit: 'UN',
  bought: 10,
  returned: 0,
  quantity: 10,
  unitPrice: 1000,
  blockers: [],
  suggestion: null,
  ...over,
})

const product = { variantId: 'v1', sku: 'CANECA', name: 'Caneca' }

describe('devolução de compra', () => {
  it('quantidade com vírgula ou ponto, até 4 casas', () => {
    expect(parseQuantity('2')).toBe(2)
    expect(parseQuantity('1,5')).toBe(1.5)
    expect(parseQuantity(' 1.25 ')).toBe(1.25)
    expect(parseQuantity('0,0001')).toBe(0.0001)
    expect(parseQuantity('1,23456')).toBeNull()
    expect(parseQuantity('0')).toBeNull()
    expect(parseQuantity('')).toBeNull()
    expect(parseQuantity('abc')).toBeNull()
  })

  it('começa sem nada marcado, com o que falta voltar e a sugestão de produto', () => {
    expect(initialChoices([item({ quantity: 2.5, suggestion: product })])).toEqual([
      { position: 1, selected: false, quantity: '2,5', product },
    ])
  })

  it('item bloqueado ou já devolvido não pode ser marcado', () => {
    expect(selectable(item())).toBe(true)
    expect(selectable(item({ quantity: 0 }))).toBe(false)
    expect(selectable(item({ blockers: ['tem IPI'] }))).toBe(false)
  })

  it('erros: quantidade vazia, acima do que falta e fracionada com estoque', () => {
    const choices: ItemChoice[] = [
      { position: 1, selected: true, quantity: '', product: null },
      { position: 2, selected: true, quantity: '11', product: null },
      { position: 3, selected: true, quantity: '1,5', product },
      { position: 4, selected: true, quantity: '1,5', product: null },
      { position: 5, selected: false, quantity: '', product: null },
    ]
    const errors = choiceErrors(
      [1, 2, 3, 4, 5].map((position) => item({ position })),
      choices,
    )
    expect([...errors.keys()]).toEqual([1, 2, 3])
    expect(errors.get(2)).toBe('No máximo 10.')
    expect(errors.get(3)).toContain('quantidade inteira')
  })

  it('item com ICMS ST só volta com a finalidade revenda', () => {
    const items = [item({ taxes: ['ICMS ST'] })]
    const choices: ItemChoice[] = [{ position: 1, selected: true, quantity: '1', product: null }]
    expect(choiceErrors(items, choices, 'resale').size).toBe(0)
    expect(choiceErrors(items, choices, 'consumption').get(1)).toContain(
      'só devolve com ST mercadoria comprada para revenda',
    )
    expect(choiceErrors([item()], choices, 'consumption').size).toBe(0)
  })

  it('explica como IPI, ST, FCP e II vão na devolução', () => {
    expect(taxNotes(item({ taxes: ['IPI', 'ICMS ST'] }))).toEqual([
      'IPI: vai como IPI devolvido, proporcional à quantidade.',
      'ICMS ST: CFOP 5411/6411 (só para revenda); base e valor vão nas informações complementares.',
    ])
    expect(taxNotes(item({ taxes: ['FCP', 'II'] }))).toEqual([
      'FCP: percentual, base e valor da nota de origem, proporcionais, vão nas informações complementares.',
      'Imposto de importação: vai no grupo próprio do item, proporcional à quantidade, e entra no total.',
    ])
    expect(taxNotes(item())).toEqual([])
  })

  it('pedido só com os marcados; emitir de novo repete as escolhas', () => {
    expect(
      toInput('resale', 0, [
        { position: 1, selected: true, quantity: '2', product },
        { position: 2, selected: false, quantity: '1', product: null },
      ]),
    ).toEqual({
      purpose: 'resale',
      shippingMode: 0,
      items: [{ position: 1, quantity: 2, variantId: 'v1' }],
    })
    const view = {
      purpose: 'consumption',
      shippingMode: 9,
      items: [
        { position: 3, quantity: 1, variantId: null, sku: null, description: 'X', unit: 'UN' },
      ],
    } as unknown as PurchaseReturnView
    expect(retryInput(view)).toEqual({
      purpose: 'consumption',
      shippingMode: 9,
      items: [{ position: 3, quantity: 1, variantId: null }],
    })
  })

  it('confere de novo enquanto alguma está emitindo', () => {
    expect(hasProcessing(undefined)).toBe(false)
    expect(hasProcessing([{ status: 'authorized' } as PurchaseReturnView])).toBe(false)
    expect(hasProcessing([{ status: 'processing' } as PurchaseReturnView])).toBe(true)
    // Cancelamento ou carta indo para a SEFAZ também.
    expect(
      hasProcessing([
        { status: 'authorized', cancellation: { status: 'processing' } } as PurchaseReturnView,
      ]),
    ).toBe(true)
    expect(
      hasProcessing([
        { status: 'authorized', corrections: [{ status: 'processing' }] } as PurchaseReturnView,
      ]),
    ).toBe(true)
  })

  it('cancelar: até o prazo, sem cancelamento ou carta indo para a SEFAZ', () => {
    const now = new Date('2026-12-27T12:00:00Z')
    const view = (over: Partial<PurchaseReturnView> = {}) =>
      ({
        status: 'authorized',
        cancellation: null,
        cancelDeadline: '2026-12-28T10:00:00.000Z',
        corrections: [],
        ...over,
      }) as PurchaseReturnView
    expect(purchaseCancelState(view(), now)).toEqual({
      kind: 'available',
      deadline: new Date('2026-12-28T10:00:00.000Z'),
    })
    expect(purchaseCancelState(view(), new Date('2026-12-28T10:01:00Z')).kind).toBe('expired')
    expect(
      purchaseCancelState(view({ cancellation: { status: 'processing' } as never }), now).kind,
    ).toBe('processing')
    expect(
      purchaseCancelState(view({ corrections: [{ status: 'processing' }] as never }), now).kind,
    ).toBe('busy')
    expect(purchaseCancelState(view({ status: 'cancelled' }), now).kind).toBe('none')
  })
})
