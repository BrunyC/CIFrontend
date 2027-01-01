import { describe, expect, it } from 'vitest'
import {
  buildOrderInput,
  draftTotals,
  EMPTY_DRAFT,
  type DraftItem,
  type OrderDraft,
} from './order-form'
import { statusActions } from './order-status'

const item = (over: Partial<DraftItem> = {}): DraftItem => ({
  variantId: 'v1',
  productName: 'Vela',
  label: 'Lavanda',
  sku: 'VELA-LAV',
  kind: 'standard',
  imageUrl: null,
  quantity: '2',
  unitPrice: '39,90',
  ...over,
})

const draft = (over: Partial<OrderDraft> = {}): OrderDraft => ({
  ...EMPTY_DRAFT,
  customer: { ...EMPTY_DRAFT.customer, name: 'Maria' },
  items: [item()],
  ...over,
})

describe('draftTotals', () => {
  it('soma itens, frete e desconto', () => {
    expect(
      draftTotals(
        draft({
          items: [item(), item({ quantity: '1', unitPrice: '10' })],
          shippingPrice: '15',
          discount: '5',
        }),
      ),
    ).toEqual({ itemsTotal: 8980, shippingPrice: 1500, discount: 500, total: 9980 })
  })

  it('campo inválido conta como zero', () => {
    expect(draftTotals(draft({ items: [item({ quantity: 'abc' })] })).total).toBe(0)
  })
})

describe('buildOrderInput', () => {
  it('monta o corpo com valores em centavos e sem campos vazios', () => {
    expect(
      buildOrderInput(
        draft({
          customer: {
            ...EMPTY_DRAFT.customer,
            name: ' Maria ',
            phone: '',
            email: 'maria@x.com',
            document: '123.456.789-09',
          },
          shippingPrice: '15,00',
          notes: '  ',
          paid: true,
          paymentMethod: 'cash',
        }),
      ),
    ).toEqual({
      ok: true,
      input: {
        customer: { name: 'Maria', email: 'maria@x.com', document: '12345678909' },
        shippingAddress: null,
        billingAddress: null,
        items: [{ variantId: 'v1', quantity: 2, unitPrice: 3990 }],
        shippingPrice: 1500,
        paid: true,
        paymentMethod: 'cash',
      },
    })
  })

  it('aponta os erros por campo', () => {
    const result = buildOrderInput(
      draft({
        customer: { ...EMPTY_DRAFT.customer, name: '', email: 'abc', document: '123' },
        items: [item({ quantity: '0', unitPrice: '' })],
        discount: '1,2,3',
      }),
    )
    expect(result).toEqual({
      ok: false,
      errors: {
        'customer.name': 'Informe o nome do cliente',
        'customer.email': 'E-mail inválido',
        'customer.document': 'Use os 11 dígitos do CPF ou os 14 caracteres do CNPJ',
        'items.0.quantity': 'Use de 1 a 10.000',
        'items.0.unitPrice': 'Informe o preço',
        discount: 'Valor inválido',
      },
    })
  })

  it('exige produto e limita o desconto ao total', () => {
    expect(buildOrderInput(draft({ items: [] }))).toMatchObject({
      ok: false,
      errors: { items: 'Adicione pelo menos um produto' },
    })
    expect(buildOrderInput(draft({ discount: '100' }))).toMatchObject({
      ok: false,
      errors: { discount: 'O desconto não pode ser maior que o total' },
    })
  })

  it('preço zero é permitido (brinde)', () => {
    expect(buildOrderInput(draft({ items: [item({ unitPrice: '0' })] }))).toMatchObject({
      ok: true,
    })
  })
})

describe('statusActions', () => {
  it('avanços primeiro, cancelar por último com aviso do estoque', () => {
    const actions = statusActions('paid', ['ready_to_ship', 'shipped', 'cancelled'])
    expect(actions.map((a) => a.label)).toEqual([
      'Pronto para envio',
      'Marcar como enviado',
      'Cancelar pedido',
    ])
    expect(actions[2]?.confirm).toMatch(/voltam para o estoque/)
  })

  it('cancelar sem pagamento avisa que o estoque não muda', () => {
    const [, cancel] = statusActions('pending_payment', ['paid', 'cancelled'])
    expect(cancel?.confirm).toMatch(/estoque não muda/)
  })
})

describe('forma de pagamento no pedido já pago', () => {
  const ready: OrderDraft = {
    ...EMPTY_DRAFT,
    customer: { ...EMPTY_DRAFT.customer, name: 'Cliente balcão' },
    items: [
      {
        variantId: 'v1',
        sku: 'SKU-1',
        productName: 'Produto',
        label: '',
        kind: 'standard',
        imageUrl: null,
        quantity: '1',
        unitPrice: '10,00',
      },
    ],
  }

  it('pago exige a forma de pagamento', () => {
    const result = buildOrderInput({ ...ready, paid: true })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.paymentMethod).toBeDefined()
  })

  it('manda a forma só com o pagamento recebido', () => {
    const paid = buildOrderInput({ ...ready, paid: true, paymentMethod: 'pix' })
    expect(paid.ok && paid.input).toMatchObject({ paid: true, paymentMethod: 'pix' })
    const unpaid = buildOrderInput({ ...ready, paymentMethod: 'pix' })
    expect(unpaid.ok && unpaid.input.paymentMethod).toBeUndefined()
  })

  it('venda presencial só vai marcada', () => {
    const counter = buildOrderInput({ ...ready, inPerson: true })
    expect(counter.ok && counter.input.inPerson).toBe(true)
    const remote = buildOrderInput(ready)
    expect(remote.ok && 'inPerson' in remote.input).toBe(false)
  })
})
