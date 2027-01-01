import { api } from '@/lib/api'

/** Como o custo do produto muda com a compra. */
export type PurchaseCostUpdate = 'average' | 'last' | 'none'

/** Como o item foi reconhecido: ligação salva, código de barras ou SKU igual ao código. */
export type EntryMatchSource = 'link' | 'barcode' | 'sku'

/** Produto da plataforma reconhecido para um item da nota. */
export interface EntryMatch {
  variantId: string
  sku: string
  productName: string
  label: string
  kind: 'standard' | 'kit'
  active: boolean
  /** Centavos. */
  costPrice: number | null
  via: EntryMatchSource
}

export interface PurchaseEntryPreviewItem {
  position: number
  code: string
  gtin: string | null
  description: string
  ncm: string
  cest: string | null
  origin: number
  unit: string
  /** Quantidade na unidade da nota. */
  noteQuantity: number
  /** Custo total do item (centavos, com frete, IPI e ST). */
  itemCost: number
  /** Unidades sugeridas no estoque (null: fracionada, o vendedor informa). */
  suggestedQuantity: number | null
  match: EntryMatch | null
}

export interface EntryPayable {
  /** "1/3". */
  label: string
  dueDate: string
  /** Centavos. */
  amount: number
}

export interface PurchaseEntryLine {
  position: number
  code: string
  description: string
  variantId: string
  sku: string
  productName: string
  quantity: number
  itemCost: number
  unitCost: number
}

export interface PurchaseEntryView {
  id: string
  accessKey: string
  series: number
  number: number
  issuedAt: string
  supplier: { legalName: string; document: string }
  /** Centavos. */
  total: number
  costUpdate: PurchaseCostUpdate
  lines: PurchaseEntryLine[]
  /** Contas a pagar lançadas com a entrada. */
  payables: number
  createdAt: string
}

export interface PurchaseEntryPreview {
  source: {
    accessKey: string
    series: number
    number: number
    issuedAt: string
    total: number
    homologation: boolean
    supplier: { legalName: string; document: string }
  }
  /** O que impede dar entrada na nota. */
  issues: string[]
  /** A nota já deu entrada. */
  existing: PurchaseEntryView | null
  items: PurchaseEntryPreviewItem[]
  payables: EntryPayable[]
  defaults: { costUpdate: PurchaseCostUpdate; createPayables: boolean }
}

export interface PurchaseEntriesPage {
  items: PurchaseEntryView[]
  total: number
  page: number
  pageSize: number
}

export interface PurchaseEntryInput {
  items: { position: number; variantId: string | null; quantity: number }[]
  costUpdate: PurchaseCostUpdate
  createPayables: boolean
}

const base = '/orders/purchase-entries'

export const purchaseKeys = {
  all: ['purchase-entries'] as const,
  list: (page: number) => ['purchase-entries', 'list', page] as const,
}

export const purchaseEntriesApi = {
  list: (page: number, signal?: AbortSignal) =>
    api<PurchaseEntriesPage>(`${base}?page=${page}`, { signal }),
  preview: (xml: string) =>
    api<PurchaseEntryPreview>(`${base}/preview`, { method: 'POST', body: { xml } }),
  confirm: (xml: string, input: PurchaseEntryInput) =>
    api<PurchaseEntryView>(base, { method: 'POST', body: { xml, ...input } }),
}
