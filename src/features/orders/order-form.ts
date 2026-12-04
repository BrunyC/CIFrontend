import { parseMoneyInput } from '@/lib/money'
import type { CreateOrderInput } from './orders-api'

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

export interface OrderDraft {
  customer: { name: string; phone: string; email: string; document: string }
  items: DraftItem[]
  shippingPrice: string
  discount: string
  notes: string
  paid: boolean
}

export const EMPTY_DRAFT: OrderDraft = {
  customer: { name: '', phone: '', email: '', document: '' },
  items: [],
  shippingPrice: '',
  discount: '',
  notes: '',
  paid: false,
}

/** Erros por campo: `customer.name`, `items.0.quantity`, `discount`... */
export type DraftErrors = Record<string, string>

export interface DraftTotals {
  itemsTotal: number
  shippingPrice: number
  discount: number
  total: number
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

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
  const name = draft.customer.name.trim()
  if (!name) errors['customer.name'] = 'Informe o nome do cliente'
  const email = draft.customer.email.trim()
  if (email && !EMAIL.test(email)) errors['customer.email'] = 'E-mail inválido'
  const document = draft.customer.document.replace(/\D/g, '')
  if (document && document.length !== 11 && document.length !== 14) {
    errors['customer.document'] = 'CPF tem 11 dígitos e CNPJ, 14'
  }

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

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  const phone = draft.customer.phone.trim()
  const notes = draft.notes.trim()
  return {
    ok: true,
    input: {
      customer: {
        name,
        ...(phone && { phone }),
        ...(email && { email }),
        ...(document && { document }),
      },
      items,
      ...(shippingPrice ? { shippingPrice } : {}),
      ...(discount ? { discount } : {}),
      ...(notes && { notes }),
      paid: draft.paid,
    },
  }
}
