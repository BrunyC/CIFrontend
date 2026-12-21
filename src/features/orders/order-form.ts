import { parseMoneyInput } from '@/lib/money'
import type { CreateOrderInput } from './orders-api'
import { buildRecipient, EMPTY_RECIPIENT, type RecipientDraft } from './recipient'
import type { PaymentMethod } from './payment'

/** Limites do pedido manual (iguais aos do backend). */
export const MAX_ORDER_ITEMS = 100
export const MAX_ITEM_QUANTITY = 10_000

/** Item como está na tela (textos digitados). */
export interface DraftItem {
  variantId: string
  productName: string
  label: string
  sku: string
  kind: 'standard' | 'kit'
  imageUrl: string | null
  quantity: string
  unitPrice: string
}

export interface OrderDraft extends RecipientDraft {
  items: DraftItem[]
  shippingPrice: string
  discount: string
  notes: string
  paid: boolean
  /** Como o cliente pagou (obrigatório com paid). */
  paymentMethod: PaymentMethod | null
  /** Venda no balcão, com o cliente presente (NF-e com indPres 1). */
  inPerson: boolean
}

export const EMPTY_DRAFT: OrderDraft = {
  ...EMPTY_RECIPIENT,
  items: [],
  shippingPrice: '',
  discount: '',
  notes: '',
  paid: false,
  paymentMethod: null,
  inPerson: false,
}

/** Erros por campo: `customer.name`, `shipping.number`, `items.0.quantity`, `discount`... */
export type DraftErrors = Record<string, string>

export interface DraftTotals {
  itemsTotal: number
  shippingPrice: number
  discount: number
  total: number
}

function parseQuantity(text: string): number | null {
  const t = text.trim()
  return /^\d+$/.test(t) ? Number(t) : null
}

/** Totais com o que está digitado (campos inválidos contam como zero). */
export function draftTotals(draft: OrderDraft): DraftTotals {
  const itemsTotal = draft.items.reduce((sum, item) => {
    const qty = parseQuantity(item.quantity) ?? 0
    const price = parseMoneyInput(item.unitPrice) ?? 0
    return sum + qty * price
  }, 0)
  const shippingPrice = parseMoneyInput(draft.shippingPrice) ?? 0
  const discount = parseMoneyInput(draft.discount) ?? 0
  return { itemsTotal, shippingPrice, discount, total: itemsTotal + shippingPrice - discount }
}

/**
 * Confere o formulário e monta o corpo do `POST /orders`. Devolve os erros
 * por campo se algo estiver errado (as mesmas regras do backend).
 */
export function buildOrderInput(
  draft: OrderDraft,
): { ok: true; input: CreateOrderInput } | { ok: false; errors: DraftErrors } {
  const errors: DraftErrors = {}
  const recipient = buildRecipient(draft, errors)

  if (draft.items.length === 0) errors.items = 'Adicione pelo menos um produto'
  if (draft.items.length > MAX_ORDER_ITEMS)
    errors.items = `Até ${MAX_ORDER_ITEMS} produtos por pedido`

  const items = draft.items.map((item, i) => {
    const quantity = parseQuantity(item.quantity)
    if (quantity === null || quantity < 1 || quantity > MAX_ITEM_QUANTITY) {
      errors[`items.${i}.quantity`] = `Use de 1 a ${MAX_ITEM_QUANTITY.toLocaleString('pt-BR')}`
    }
    const unitPrice = parseMoneyInput(item.unitPrice)
    if (unitPrice === null) errors[`items.${i}.unitPrice`] = 'Informe o preço'
    if (unitPrice === undefined) errors[`items.${i}.unitPrice`] = 'Valor inválido'
    return { variantId: item.variantId, quantity: quantity ?? 0, unitPrice: unitPrice ?? 0 }
  })

  const shippingPrice = parseMoneyInput(draft.shippingPrice)
  if (shippingPrice === undefined) errors.shippingPrice = 'Valor inválido'
  const discount = parseMoneyInput(draft.discount)
  if (discount === undefined) errors.discount = 'Valor inválido'

  const totals = draftTotals(draft)
  if (!errors.discount && totals.discount > totals.itemsTotal + totals.shippingPrice) {
    errors.discount = 'O desconto não pode ser maior que o total'
  }

  if (draft.paid && !draft.paymentMethod) errors.paymentMethod = 'Escolha como o cliente pagou'

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  const notes = draft.notes.trim()
  return {
    ok: true,
    input: {
      ...recipient,
      items,
      ...(shippingPrice ? { shippingPrice } : {}),
      ...(discount ? { discount } : {}),
      ...(notes && { notes }),
      paid: draft.paid,
      ...(draft.inPerson && { inPerson: true }),
      ...(draft.paid && draft.paymentMethod && { paymentMethod: draft.paymentMethod }),
    },
  }
}
