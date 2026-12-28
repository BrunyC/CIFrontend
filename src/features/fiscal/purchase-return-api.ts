import { api } from '@/lib/api'
import type { InvoiceFile, InvoiceView } from './nfe-api'

/** Para que a mercadoria foi comprada (define o CFOP da devolução). */
export type PurchasePurpose = 'resale' | 'industrialization' | 'fixed_asset' | 'consumption'

/** Modalidade do frete: 0 por conta da loja, 1 do fornecedor, 9 sem transporte. */
export type PurchaseShippingMode = 0 | 1 | 9

/** Devolução de compra (NF-e de saída para o fornecedor). */
export interface PurchaseReturnView extends InvoiceView {
  /** Ordem da devolução na nota do fornecedor (1, 2...). */
  sequence: number
  source: {
    accessKey: string
    series: number
    number: number
    issuedAt: string
    supplierName: string
    supplierDocument: string
  }
  purpose: PurchasePurpose
  shippingMode: PurchaseShippingMode
  items: {
    position: number
    description: string
    quantity: number
    unit: string
    /** SKU da plataforma ligado (baixa o estoque); null: sem ligação. */
    sku: string | null
    variantId: string | null
  }[]
  /** Centavos; null enquanto o número é reservado. */
  total: number | null
  /** A baixa do estoque já foi pedida. */
  stockRequested: boolean
}

export interface PurchaseReturnsPage {
  items: PurchaseReturnView[]
  total: number
  page: number
  pageSize: number
}

/** Item da nota do fornecedor, com o que ainda pode voltar. */
export interface PurchaseReturnableItem {
  position: number
  code: string
  description: string
  unit: string
  bought: number
  returned: number
  /** Ainda pode voltar. */
  quantity: number
  /** Centavos. */
  unitPrice: number
  /** Impostos que a devolução repete ("IPI", "ICMS ST", "FCP", "II"). */
  taxes?: string[]
  /** O que impede devolver o item pela plataforma. */
  blockers: string[]
  /** Produto com o mesmo SKU que o código do fornecedor. */
  suggestion: { variantId: string; sku: string; name: string } | null
}

/** O XML do fornecedor lido, antes de emitir. */
export interface PurchaseReturnPreview {
  source: {
    accessKey: string
    series: number
    number: number
    issuedAt: string
    total: number
    homologation: boolean
    supplier: {
      legalName: string
      document: string
      stateRegistration: string | null
      city: string
      state: string
    }
  }
  interstate: boolean
  /** O que impede qualquer devolução desta nota (empresa ou nota). */
  issues: string[]
  items: PurchaseReturnableItem[]
  /** Devoluções já feitas desta nota, a mais recente primeiro. */
  returns: PurchaseReturnView[]
}

export interface PurchaseReturnItemInput {
  position: number
  quantity: number
  variantId: string | null
}

export interface PurchaseReturnInput {
  purpose: PurchasePurpose
  shippingMode: PurchaseShippingMode
  items: PurchaseReturnItemInput[]
}

export type PurchaseReturnFileKind = 'xml' | 'danfe' | 'fornecedor' | 'cancelamento'

const base = '/orders/purchase-returns'

export const purchaseReturnApi = {
  list: (page: number, signal?: AbortSignal) =>
    api<PurchaseReturnsPage>(`${base}?page=${page}`, { signal }),
  preview: (xml: string) =>
    api<PurchaseReturnPreview>(`${base}/preview`, { method: 'POST', body: { xml } }),
  /** Pede a emissão; volta "emitindo" e o resultado chega depois. */
  issue: (xml: string, input: PurchaseReturnInput) =>
    api<{ purchaseReturn: PurchaseReturnView }>(base, {
      method: 'POST',
      body: { xml, ...input },
    }),
  /** Emite de novo a rejeitada (mesmo número, XML guardado). */
  retry: (id: string, input: PurchaseReturnInput) =>
    api<{ purchaseReturn: PurchaseReturnView }>(`${base}/${encodeURIComponent(id)}/retry`, {
      method: 'POST',
      body: input,
    }),
  /** Pede o cancelamento; volta "cancelando" e o resultado chega depois. */
  cancel: (id: string, reason: string) =>
    api<{ purchaseReturn: PurchaseReturnView }>(`${base}/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: { reason },
    }),
  /** Pede a carta de correção; volta com a carta "enviando". */
  correct: (id: string, text: string) =>
    api<{ purchaseReturn: PurchaseReturnView }>(`${base}/${encodeURIComponent(id)}/correction`, {
      method: 'POST',
      body: { text },
    }),
  correctionFile: (id: string, sequence: number, format: 'xml' | 'pdf') =>
    api<InvoiceFile>(`${base}/${encodeURIComponent(id)}/correction/${sequence}?format=${format}`),
  recheck: (id: string) =>
    api<{ resent: number }>(`${base}/${encodeURIComponent(id)}/recheck`, { method: 'POST' }),
  file: (id: string, kind: PurchaseReturnFileKind) =>
    api<InvoiceFile>(`${base}/${encodeURIComponent(id)}/${kind}`),
}

/** Aba da devolução de compra na tela Nota fiscal. */
export const PURCHASE_RETURN_PATH = '/nota-fiscal?aba=devolucao-compra'
