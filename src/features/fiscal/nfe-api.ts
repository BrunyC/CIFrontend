import { api } from '@/lib/api'
import type { OrderStatus, PostalAddress } from '@/features/orders/orders-api'

/** Onde corrigir: dados da empresa, certificado A1, cadastro do produto ou o próprio pedido. */
export type NfeIssueScope = 'company' | 'certificate' | 'product' | 'order'

export interface NfeIssue {
  scope: NfeIssueScope
  message: string
  /** Produto a corrigir (scope `product`). */
  productId?: string
}

export interface NfePreviewItem {
  position: number
  productId: string | null
  sku: string
  description: string
  ncm: string | null
  cest: string | null
  origin: number | null
  /** Do produto, conforme o estado do cliente; null enquanto falta. */
  cfop: string | null
  csosn: string | null
  /** CST e classificação tributária do IBS/CBS. */
  ibsCbsCst: string | null
  ibsCbsClassTrib: string | null
  unit: string
  quantity: number
  /** Centavos. */
  unitPrice: number
  /** Quantidade x unitário. */
  total: number
  /** Parte do frete do pedido que cabe ao item. */
  shipping: number
  /** Parte do desconto do pedido que cabe ao item. */
  discount: number
  /** Kit: sai como um item só, com os dados fiscais do cadastro do kit. */
  kit: boolean
}

/** Como ficaria a NF-e do pedido (não emite nada). */
export interface NfePreview {
  /** Sem pendências: dá para emitir. */
  ready: boolean
  issues: NfeIssue[]
  /** Ainda não impedem a emissão (ex.: IBS/CBS antes da obrigatoriedade). */
  warnings: NfeIssue[]
  series: number
  number: number
  operationNature: string
  /** null enquanto falta o estado da empresa ou do cliente. */
  interstate: boolean | null
  issuer: {
    legalName: string | null
    document: string | null
    stateRegistration: string | null
    address: PostalAddress | null
  }
  recipient: {
    name: string
    document: string | null
    email: string | null
    phone: string | null
    address: PostalAddress | null
  }
  items: NfePreviewItem[]
  totals: { products: number; shipping: number; discount: number; total: number }
  additionalInfo: string | null
}

export interface NfePendingOrder {
  id: string
  number: number
  customerName: string
  status: OrderStatus
  issues: NfeIssue[]
}

/** Pendências da empresa e dos pedidos pagos ainda não enviados. */
export interface NfePending {
  company: NfeIssue[]
  /** Ainda não impedem a emissão (ex.: certificado perto de vencer). */
  companyWarnings: NfeIssue[]
  orders: NfePendingOrder[]
  /** Pedidos conferidos (os mais recentes, até 200). */
  scanned: number
}

export type InvoiceStatus = 'processing' | 'authorized' | 'rejected'

/** NF-e de venda do pedido (uma por pedido). */
export interface InvoiceView {
  id: string
  orderId: string
  status: InvoiceStatus
  /** Tentativas de envio (a rejeitada é enviada de novo com o mesmo número). */
  attempt: number
  /** null enquanto o número é reservado. */
  series: number | null
  number: number | null
  /** Homologação = teste, sem valor fiscal. */
  environment: 'homologation' | 'production' | null
  accessKey: string | null
  protocol: string | null
  authorizedAt: string | null
  rejection: { code: string; message: string } | null
  /** XML e DANFE disponíveis para baixar. */
  hasFiles: boolean
  requestedAt: string
  finishedAt: string | null
}

export type InvoiceFileKind = 'xml' | 'danfe'

export interface InvoiceFile {
  fileName: string
  contentType: string
  base64: string
}

export const nfeApi = {
  preview: (orderId: string, signal?: AbortSignal) =>
    api<NfePreview>(`/orders/${encodeURIComponent(orderId)}/nfe-preview`, { signal }),
  pending: (signal?: AbortSignal) => api<NfePending>('/orders/nfe-pending', { signal }),
  invoice: (orderId: string, signal?: AbortSignal) =>
    api<{ invoice: InvoiceView | null }>(`/orders/${encodeURIComponent(orderId)}/nfe`, { signal }),
  /** Pede a emissão; a nota volta "emitindo" e o resultado chega depois. */
  issue: (orderId: string) =>
    api<{ invoice: InvoiceView }>(`/orders/${encodeURIComponent(orderId)}/nfe`, {
      method: 'POST',
    }),
  /** Emite as notas de vários pedidos (até 50); cada um volta com a nota ou o motivo. */
  issueMany: (orderIds: string[]) =>
    api<{ results: BatchIssueResult[] }>('/orders/nfe/batch', {
      method: 'POST',
      body: { orderIds },
    }),
  file: (orderId: string, kind: InvoiceFileKind) =>
    api<InvoiceFile>(`/orders/${encodeURIComponent(orderId)}/nfe/${kind}`),
}

/** Aba do certificado A1 na tela Nota fiscal. */
export const CERTIFICATE_PATH = '/nota-fiscal?aba=certificado'

/** Resultado de um pedido na emissão em lote. */
export type BatchIssueResult =
  | { orderId: string; invoice: InvoiceView; error?: undefined }
  | { orderId: string; error: string; invoice?: undefined }

/** Link para corrigir a pendência (null: corrige no próprio pedido). */
export function issueLink(issue: NfeIssue): string | null {
  if (issue.scope === 'company') return '/empresa'
  if (issue.scope === 'certificate') return CERTIFICATE_PATH
  if (issue.scope === 'product' && issue.productId) {
    return `/produtos/${issue.productId}?corrigir=fiscal`
  }
  return null
}
