import type {
  PurchasePurpose,
  PurchaseReturnableItem,
  PurchaseReturnInput,
  PurchaseReturnView,
  PurchaseShippingMode,
} from './purchase-return-api'

export const PURPOSE_LABELS: Record<PurchasePurpose, string> = {
  resale: 'Revenda (CFOP 5202/6202)',
  industrialization: 'Industrialização (CFOP 5201/6201)',
  fixed_asset: 'Ativo imobilizado (CFOP 5553/6553)',
  consumption: 'Uso e consumo (CFOP 5556/6556)',
}

export const PURPOSES = Object.keys(PURPOSE_LABELS) as PurchasePurpose[]

export const SHIPPING_MODE_LABELS: Record<PurchaseShippingMode, string> = {
  0: 'Por conta da loja',
  1: 'Por conta do fornecedor',
  9: 'Sem transporte',
}

export const SHIPPING_MODES: PurchaseShippingMode[] = [0, 1, 9]

/** Escolha de um item da nota do fornecedor na tela. */
export interface ItemChoice {
  position: number
  selected: boolean
  /** Como digitado (aceita vírgula). */
  quantity: string
  /** Produto da plataforma ligado (baixa o estoque). */
  product: { variantId: string; sku: string; name: string } | null
}

/** Quantidade em texto (pt-BR) para o campo. */
export function quantityText(n: number): string {
  return String(n).replace('.', ',')
}

/**
 * "1,5" ou "1.5" → 1.5; vazio ou inválido → null. Até 4 casas, como sai na
 * nota (sem separador de milhar).
 */
export function parseQuantity(text: string): number | null {
  const clean = text.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,4})?$/.test(clean)) return null
  const n = Number(clean)
  return n > 0 ? n : null
}

/** Começa sem nada marcado, com o que ainda pode voltar e a sugestão de produto. */
export function initialChoices(items: PurchaseReturnableItem[]): ItemChoice[] {
  return items.map((item) => ({
    position: item.position,
    selected: false,
    quantity: quantityText(item.quantity),
    product: item.suggestion,
  }))
}

/** Pode ser marcado: ainda tem o que voltar e nada bloqueia. */
export function selectable(item: PurchaseReturnableItem): boolean {
  return item.quantity > 0 && item.blockers.length === 0
}

/** Problema da escolha de cada item marcado (posição → mensagem). */
export function choiceErrors(
  items: PurchaseReturnableItem[],
  choices: ItemChoice[],
  purpose?: PurchasePurpose,
): Map<number, string> {
  const errors = new Map<number, string>()
  for (const choice of choices) {
    if (!choice.selected) continue
    const item = items.find((i) => i.position === choice.position)
    if (!item) continue
    const quantity = parseQuantity(choice.quantity)
    if (quantity === null) {
      errors.set(choice.position, 'Informe a quantidade (até 4 casas decimais).')
    } else if (quantity > item.quantity) {
      errors.set(choice.position, `No máximo ${quantityText(item.quantity)}.`)
    } else if (purpose && purpose !== 'resale' && hasSt(item)) {
      errors.set(
        choice.position,
        'Item com ICMS ST: a plataforma só devolve com ST mercadoria comprada para revenda.',
      )
    } else if (choice.product && !Number.isInteger(quantity)) {
      errors.set(
        choice.position,
        'Item ligado ao estoque: use quantidade inteira (ou tire a ligação).',
      )
    }
  }
  return errors
}

/** O item tem ICMS por substituição tributária na nota do fornecedor. */
export function hasSt(item: Pick<PurchaseReturnableItem, 'taxes'>): boolean {
  return item.taxes?.includes('ICMS ST') ?? false
}

const TAX_NOTES: Record<string, string> = {
  IPI: 'IPI: vai como IPI devolvido, proporcional à quantidade.',
  'ICMS ST':
    'ICMS ST: CFOP 5411/6411 (só para revenda); base e valor vão nas informações complementares.',
  FCP: 'FCP: percentual, base e valor da nota de origem, proporcionais, vão nas informações complementares.',
  II: 'Imposto de importação: vai no grupo próprio do item, proporcional à quantidade, e entra no total.',
}

/** Como cada imposto do item vai na devolução (para a tela). */
export function taxNotes(item: Pick<PurchaseReturnableItem, 'taxes'>): string[] {
  return (item.taxes ?? []).map((tax) => TAX_NOTES[tax] ?? tax)
}

/** O pedido de emissão (só os itens marcados). */
export function toInput(
  purpose: PurchasePurpose,
  shippingMode: PurchaseShippingMode,
  choices: ItemChoice[],
): PurchaseReturnInput {
  return {
    purpose,
    shippingMode,
    items: choices
      .filter((c) => c.selected)
      .map((c) => ({
        position: c.position,
        quantity: parseQuantity(c.quantity) ?? 0,
        variantId: c.product?.variantId ?? null,
      })),
  }
}

/** Emitir de novo a rejeitada com as mesmas escolhas. */
export function retryInput(view: PurchaseReturnView): PurchaseReturnInput {
  return {
    purpose: view.purpose,
    shippingMode: view.shippingMode,
    items: view.items.map((i) => ({
      position: i.position,
      quantity: i.quantity,
      variantId: i.variantId,
    })),
  }
}

/** Alguma emitindo: a lista confere de novo até sair o resultado. */
export function hasProcessing(list: PurchaseReturnView[] | undefined): boolean {
  return !!list?.some((r) => r.status === 'processing')
}
