import type { ReturnableItem, ReturnItemRequest, ReturnOverview } from './nfe-api'

/** Quanto volta de cada item (posição na nota de venda); 0 = não voltou. */
export type ReturnSelection = Record<number, number>

/** Itens que ainda podem voltar (os que já voltaram inteiros ficam de fora). */
export function availableItems(items: readonly ReturnableItem[]): ReturnableItem[] {
  return items.filter((i) => i.quantity > 0)
}

/**
 * Dá para pedir uma nota de devolução agora: a primeira, mais uma (com algo
 * ainda por voltar) ou a rejeitada de novo; não enquanto uma está emitindo.
 */
export function canRequestReturn(overview: ReturnOverview): boolean {
  return (
    overview.check.allowed &&
    availableItems(overview.items).length > 0 &&
    overview.invoice?.status !== 'processing'
  )
}

/** Começa com tudo (o que ainda pode voltar) voltando. */
export function fullSelection(items: readonly ReturnableItem[]): ReturnSelection {
  return Object.fromEntries(items.map((i) => [i.position, i.quantity]))
}

/** Itens escolhidos, só com quantidade válida (1 até o que ainda pode voltar). */
export function selectedItems(
  items: readonly ReturnableItem[],
  selection: ReturnSelection,
): ReturnItemRequest[] {
  return items.flatMap((i) => {
    const quantity = selection[i.position] ?? 0
    return Number.isInteger(quantity) && quantity >= 1 && quantity <= i.quantity
      ? [{ position: i.position, quantity }]
      : []
  })
}

/** Tudo o que ainda podia voltar está voltando (a API recebe sem itens). */
export function isFullReturn(
  items: readonly ReturnableItem[],
  selection: ReturnSelection,
): boolean {
  return items.every((i) => selection[i.position] === i.quantity)
}

/** Valor dos produtos que voltam (centavos; frete e desconto o backend rateia). */
export function selectionValue(
  items: readonly ReturnableItem[],
  selection: ReturnSelection,
): number {
  return selectedItems(items, selection).reduce((sum, req) => {
    const item = items.find((i) => i.position === req.position)
    return sum + (item ? item.unitPrice * req.quantity : 0)
  }, 0)
}

/** Itens escolhidos sem CFOP de devolução conhecido (impedem a emissão). */
export function missingCfop(
  items: readonly ReturnableItem[],
  selection: ReturnSelection,
): ReturnableItem[] {
  const chosen = new Set(selectedItems(items, selection).map((r) => r.position))
  return items.filter((i) => chosen.has(i.position) && i.returnCfop === null)
}
