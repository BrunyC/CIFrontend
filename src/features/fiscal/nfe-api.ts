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
    /** Números, "ISENTO" ou null (não contribuinte). */
    stateRegistration?: string | null
    email: string | null
    phone: string | null
    address: PostalAddress | null
  }
  items: NfePreviewItem[]
  totals: { products: number; shipping: number; discount: number; total: number }
  additionalInfo: string | null
  /**
   * Intermediador da venda: 'none' na loja própria (Nuvemshop), o CNPJ do
   * marketplace e o id do vendedor nele, ou null (venda presencial).
   */
  saleIntermediary?: 'none' | { document: string; sellerId: string } | null
  /** Presença do comprador (indPres): no balcão ou pela internet. */
  presence?: 'in_person' | 'internet'
  /** Forma de pagamento da nota (tPag: 01, 03, 04, 15, 17, 18, 99...). */
  paymentType?: string
  /** Modalidade do frete (modFrete): 0 vendedor, 1 comprador, 9 sem transporte. */
  shippingMode?: 0 | 1 | 9
  /**
   * Frete do pedido fora da nota (centavos): pago pelo comprador ao Mercado
   * Livre no Mercado Envios, que contrata o transporte e fica com o valor.
   */
  shippingOutside?: number
}

export interface NfePendingOrder {
  id: string
  number: number
  customerName: string
  status: OrderStatus
  issues: NfeIssue[]
}

/** Pedido cancelado com a NF-e ainda autorizada. */
export interface NfeCancelPendingOrder {
  id: string
  number: number
  customerName: string
  invoiceNumber: number | null
  invoiceSeries: number | null
  /** Até quando a nota pode ser cancelada (null: já não há prazo). */
  cancelDeadline: string | null
  cancellation: 'processing' | 'refused' | null
}

/** Pedido devolvido sem nota de devolução autorizada. */
export interface NfeReturnPendingOrder {
  id: string
  number: number
  customerName: string
  invoiceNumber: number | null
  invoiceSeries: number | null
  /** Nota de devolução já pedida (null: nenhuma). */
  returnStatus: 'processing' | 'rejected' | null
}

/** Pendências da empresa e dos pedidos pagos ainda não enviados. */
export interface NfePending {
  company: NfeIssue[]
  /** Ainda não impedem a emissão (ex.: certificado perto de vencer). */
  companyWarnings: NfeIssue[]
  orders: NfePendingOrder[]
  /** Pedidos conferidos (os mais recentes, até 200). */
  scanned: number
  /** Pedidos cancelados com a NF-e ainda autorizada. */
  cancelPending: NfeCancelPendingOrder[]
  /** Pedidos devolvidos sem nota de devolução. */
  returnPending: NfeReturnPendingOrder[]
  /** Números reservados que não viraram nota (inutilizar). */
  unusedNumbers: number
}

/**
 * denied: uso denegado pela SEFAZ (irregularidade do emitente ou do
 * destinatário). O número fica usado; só o XML fica guardado, sem DANFE.
 */
export type InvoiceStatus = 'processing' | 'authorized' | 'rejected' | 'cancelled' | 'denied'

/** Mínimo e máximo do motivo do cancelamento (exigência da SEFAZ). */
export const CANCEL_REASON_MIN = 15
export const CANCEL_REASON_MAX = 255

/** Pedido de cancelamento da nota autorizada. */
export interface InvoiceCancellation {
  status: 'processing' | 'refused' | 'done'
  reason: string
  requestedAt: string
  protocol: string | null
  cancelledAt: string | null
  refusal: { code: string; message: string } | null
  /** XML do evento disponível para baixar. */
  hasXml: boolean
  /** Cancelando há mais tempo que o normal (dá para consultar de novo). */
  stuck: boolean
}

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
  /** DANFE disponível (a nota denegada só tem o XML). */
  hasDanfe?: boolean
  requestedAt: string
  finishedAt: string | null
  /** Emitindo há mais tempo que o normal (dá para consultar de novo). */
  stuck: boolean
  /** Até quando a nota autorizada pode ser cancelada (null: não se aplica). */
  cancelDeadline: string | null
  cancellation: InvoiceCancellation | null
  /** Cartas de correção, a mais recente primeiro (vale a última registrada). */
  corrections: InvoiceCorrection[]
}

/** Carta de correção (CC-e) da nota: a registrada mais recente substitui as anteriores. */
export interface InvoiceCorrection {
  /** Número da carta na nota (1 a 20). */
  sequence: number
  text: string
  status: 'processing' | 'registered' | 'refused'
  requestedAt: string
  protocol: string | null
  registeredAt: string | null
  refusal: { code: string; message: string } | null
  hasXml: boolean
  /** PDF da carta (as registradas antes do PDF existir só têm o XML). */
  hasPdf?: boolean
  /** Indo para a SEFAZ há mais tempo que o normal. */
  stuck: boolean
}

/** Texto da carta de correção (exigência da SEFAZ) e quantas cabem por nota. */
export const CORRECTION_TEXT_MIN = 15
export const CORRECTION_TEXT_MAX = 1000
export const MAX_CORRECTIONS = 20

export type InvoiceFileKind = 'xml' | 'danfe' | 'cancelamento'

/** Nota de devolução de venda (entrada emitida pela loja quando a mercadoria volta). */
export interface ReturnInvoiceView extends InvoiceView {
  /** Ordem da devolução no pedido (1, 2...). */
  sequence: number
  /** Nota de venda devolvida. */
  sale: { series: number; number: number; accessKey: string }
  items: { description: string; quantity: number; unit: string }[]
  /** Centavos; null enquanto o número é reservado. */
  total: number | null
}

/** Item da nota de venda que pode voltar. */
export interface ReturnableItem {
  position: number
  sku: string
  description: string
  unit: string
  /** Quantidade que ainda pode voltar (vendida menos a que já voltou). */
  quantity: number
  /** Quantidade vendida. */
  sold: number
  /** Quantidade que já voltou em outras notas de devolução. */
  returned: number
  /** Centavos. */
  unitPrice: number
  saleCfop: string
  /** null: sem CFOP de devolução conhecido. */
  returnCfop: string | null
}

export interface ReturnOverview {
  /** Notas de devolução do pedido (pode haver várias), da mais recente para a mais antiga. */
  returns: ReturnInvoiceView[]
  /** A mais recente (a que pode estar emitindo ou rejeitada). */
  invoice: ReturnInvoiceView | null
  /** Dá para emitir (mais uma)? Com o motivo, se não. */
  check: { allowed: boolean; message: string | null }
  items: ReturnableItem[]
}

export interface ReturnItemRequest {
  position: number
  quantity: number
}

/** Faixa de números da NF-e (inclusive nas duas pontas). */
export interface NumberRange {
  from: number
  to: number
}

/** Faixa sem nota com o prazo para inutilizar. */
export interface NumberGap extends NumberRange {
  /**
   * Até quando inutilizar: dia 10 do mês seguinte à quebra da sequência
   * (ISO). null: nenhum número depois da faixa virou nota ainda.
   */
  deadline?: string | null
}

/** Numeração de uma série: números reservados que não viraram nota. */
export interface NfeSeriesGaps {
  series: number
  first: number | null
  last: number
  /** As primeiras faixas sem nota. */
  gaps: NumberGap[]
  /** Quantos números sem nota ao todo. */
  gapCount: number
}

export type NfeVoidStatus = 'processing' | 'voided' | 'refused'

/** Inutilização de uma faixa de números na SEFAZ. */
export interface NfeVoidView extends NumberRange {
  id: string
  series: number
  reason: string
  status: NfeVoidStatus
  requestedAt: string
  protocol: string | null
  voidedAt: string | null
  refusal: { code: string; message: string } | null
  hasXml: boolean
  /** Indo para a SEFAZ há mais tempo que o normal. */
  stuck: boolean
}

export interface NfeNumbersOverview {
  series: NfeSeriesGaps[]
  /** As mais recentes primeiro. */
  voids: NfeVoidView[]
}

export interface InvoiceFile {
  fileName: string
  contentType: string
  base64: string
}

export const nfeApi = {
  preview: (orderId: string, signal?: AbortSignal) =>
    api<NfePreview>(`/orders/${encodeURIComponent(orderId)}/nfe-preview`, { signal }),
  pending: (signal?: AbortSignal) => api<NfePending>('/orders/nfe-pending', { signal }),
  /** ZIP com os XML fiscais do mês (AAAA-MM) e o resumo; 404 se o mês não tem nada. */
  exportXml: (month: string) =>
    api<InvoiceFile>(`/orders/nfe-export?month=${encodeURIComponent(month)}`),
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
  /** Pede o cancelamento; a nota volta "cancelando" e o resultado chega depois. */
  cancel: (orderId: string, reason: string) =>
    api<{ invoice: InvoiceView }>(`/orders/${encodeURIComponent(orderId)}/nfe/cancel`, {
      method: 'POST',
      body: { reason },
    }),
  /** Pede a carta de correção; volta com a carta "processing" e o resultado chega depois. */
  correct: (orderId: string, text: string) =>
    api<{ invoice: InvoiceView }>(`/orders/${encodeURIComponent(orderId)}/nfe/correction`, {
      method: 'POST',
      body: { text },
    }),
  /** Reenvia o que do pedido está demorando (409 se nada está). */
  recheck: (orderId: string) =>
    api<{ resent: number }>(`/orders/${encodeURIComponent(orderId)}/nfe/recheck`, {
      method: 'POST',
    }),
  /** Carta de correção de uma nota de devolução (pela ordem no pedido). */
  correctReturn: (orderId: string, returnSequence: number, text: string) =>
    api<{ invoice: ReturnInvoiceView }>(
      `/orders/${encodeURIComponent(orderId)}/nfe/return/${returnSequence}/correction`,
      { method: 'POST', body: { text } },
    ),
  /** XML ou PDF da carta (returnSequence: carta de uma nota de devolução). */
  correctionFile: (
    orderId: string,
    sequence: number,
    format: 'xml' | 'pdf' = 'xml',
    returnSequence?: number,
  ) =>
    api<InvoiceFile>(
      `/orders/${encodeURIComponent(orderId)}/nfe/${
        returnSequence === undefined ? '' : `return/${returnSequence}/`
      }correction/${sequence}?format=${format}`,
    ),
  returnOverview: (orderId: string, signal?: AbortSignal) =>
    api<ReturnOverview>(`/orders/${encodeURIComponent(orderId)}/nfe/return`, { signal }),
  /** Pede a nota de devolução (sem itens: tudo); volta "emitindo". */
  issueReturn: (orderId: string, items?: ReturnItemRequest[]) =>
    api<{ invoice: ReturnInvoiceView }>(`/orders/${encodeURIComponent(orderId)}/nfe/return`, {
      method: 'POST',
      body: items ? { items } : {},
    }),
  returnFile: (orderId: string, kind: 'xml' | 'danfe', sequence: number) =>
    api<InvoiceFile>(
      `/orders/${encodeURIComponent(orderId)}/nfe/return/${kind}?sequence=${sequence}`,
    ),
  file: (orderId: string, kind: InvoiceFileKind) =>
    api<InvoiceFile>(`/orders/${encodeURIComponent(orderId)}/nfe/${kind}`),
  numbers: (signal?: AbortSignal) => api<NfeNumbersOverview>('/orders/nfe-numbers', { signal }),
  /** Pede a inutilização; volta "inutilizando" e o resultado chega depois. */
  voidNumbers: (input: { series: number; from: number; to: number; reason: string }) =>
    api<{ void: NfeVoidView }>('/orders/nfe-numbers/void', { method: 'POST', body: input }),
  /** Reenvia a inutilização que está demorando (409 se não está). */
  recheckVoid: (voidId: string) =>
    api<{ resent: number }>(`/orders/nfe-numbers/voids/${encodeURIComponent(voidId)}/recheck`, {
      method: 'POST',
    }),
  voidFile: (voidId: string) =>
    api<InvoiceFile>(`/orders/nfe-numbers/voids/${encodeURIComponent(voidId)}/xml`),
}

/** Aba da numeração (números sem nota e inutilizações) na tela Nota fiscal. */
export const NUMBERING_PATH = '/nota-fiscal?aba=numeracao'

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
