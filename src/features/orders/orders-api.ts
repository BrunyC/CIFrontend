import { api } from '@/lib/api'
import type { BrazilState } from '@/lib/brazil'
import type { VariantAttribute } from '@/features/catalog/catalog-api'
import type { PaymentMethod } from './payment'

export type OrderStatus =
  'pending_payment' | 'paid' | 'ready_to_ship' | 'shipped' | 'delivered' | 'cancelled' | 'returned'

export type OrderChannel = 'manual' | 'mercadolivre' | 'shopee' | 'nuvemshop'

export interface OrderSummary {
  id: string
  number: number
  channel: OrderChannel
  /** Conta do canal que vendeu (no ML, o user_id); null em pedido manual. */
  channelAccountId: string | null
  /** Número do pedido no canal; null em pedido manual. */
  channelOrderId: string | null
  status: OrderStatus
  customerName: string
  /** Soma das quantidades. */
  itemCount: number
  firstItem: { productName: string; label: string; imageUrl: string | null }
  /** Quantos itens diferentes além do primeiro. */
  otherItems: number
  /** Centavos. */
  total: number
  /** Comprado junto com outros pedidos no canal (carrinho). */
  inGroup: boolean
  /** Envio pelo canal (Mercado Envios); null em pedido manual. */
  shipment: OrderShipment | null
  /** NF-e do pedido (null: nenhuma emitida). */
  invoice: OrderInvoiceSummary | null
  createdAt: string
}

export type OrderInvoiceFilter = OrderInvoiceSummary['status'] | 'none'

/** Situação da NF-e na lista de pedidos. */
export interface OrderInvoiceSummary {
  status: 'processing' | 'authorized' | 'rejected' | 'cancelled' | 'denied'
  number: number | null
  series: number | null
}

/** Envio pelo canal, como o canal informa. */
export interface OrderShipment {
  externalId: string
  /** Conta do canal (no ML, o user_id): as etiquetas saem por conta. */
  accountId: string | null
  /** drop_off, xd_drop_off, cross_docking, self_service (Flex), fulfillment (Full). */
  logisticType: string | null
  /** pending, handling, ready_to_ship, shipped... */
  status: string | null
  /** ready_to_print, printed, invoice_pending, buffered... */
  substatus: string | null
  /** Prazo para despachar (ISO). */
  handlingDeadline: string | null
  trackingNumber: string | null
}

export interface OrderPage {
  items: OrderSummary[]
  total: number
  page: number
  pageSize: number
  /** Pedidos por status com os mesmos filtros (sem o de status). */
  counts: Record<OrderStatus | 'all', number>
}

export interface OrderItem {
  /** null: item de canal cujo SKU não está no catálogo (não mexe no estoque). */
  variantId: string | null
  productId: string | null
  /** Vazio quando o anúncio do canal não tem SKU. */
  sku: string
  productName: string
  label: string
  kind: 'standard' | 'kit'
  imageUrl: string | null
  quantity: number
  /** Centavos. */
  unitPrice: number
  total: number
  /** Parte do desconto do pedido indicada neste item (centavos). */
  discount?: number
  /** Ligado a uma variação do catálogo. */
  linked: boolean
  /** Ligado depois do pagamento: este item não baixou estoque. */
  lateLink: boolean
  /** Anúncio e variação no canal (pedido importado). */
  externalItemId: string | null
  externalVariationId: string | null
}

export interface OrderCustomer {
  name: string
  phone: string | null
  email: string | null
  document: string | null
  /** Números (contribuinte), "ISENTO" ou null (não contribuinte). */
  stateRegistration?: string | null
}

/** Endereço no formato da NF-e. */
export interface PostalAddress {
  /** 8 dígitos. */
  zipCode: string
  street: string
  /** "S/N" quando não há número. */
  number: string
  complement: string | null
  district: string
  city: string
  state: BrazilState
  /** Código IBGE do município (7 dígitos). */
  cityCode: string | null
}

/** Endereço de um CEP (sem número e complemento). */
export interface PostalCodeAddress {
  zipCode: string
  /** Vazio no CEP geral de cidade pequena. */
  street: string
  district: string
  city: string
  state: BrazilState
  cityCode: string | null
}

/** Empresa pelo CNPJ (dados públicos da Receita Federal). */
export interface CnpjCompany {
  document: string
  legalName: string
  tradeName: string | null
  /** Situação na Receita ("Ativa", "Baixada"...). */
  status: string
  active: boolean
  /** Inscrição estadual ativa na UF do endereço (só dígitos), quando o serviço informa. */
  stateRegistration: string | null
  taxRegime: 'mei' | 'simples_nacional' | null
  phone: string | null
  email: string | null
  address: PostalAddress | null
}

/** Cliente e endereços: no cadastro e na correção do pedido. */
export interface RecipientInput {
  customer: {
    name: string
    phone?: string
    email?: string
    document?: string
    stateRegistration?: string
  }
  /** null: sem endereço de entrega. */
  shippingAddress: PostalAddress | null
  /** null: a nota usa o endereço de entrega. */
  billingAddress: PostalAddress | null
}

export type OrderStockStatus = 'pending' | 'deducted' | 'insufficient'

export interface OrderStockShortage {
  variantId: string
  sku: string
  requested: number
  available: number
}

export interface OrderDetail {
  id: string
  number: number
  channel: OrderChannel
  ref: { channel: string; accountId: string; externalId: string } | null
  status: OrderStatus
  /** Para onde o pedido pode ir agora. */
  nextStatuses: OrderStatus[]
  customer: OrderCustomer
  shippingAddress: PostalAddress | null
  /** null: a nota usa o endereço de entrega. */
  billingAddress: PostalAddress | null
  /** Cliente e endereços ainda podem ser corrigidos (não cancelado nem devolvido). */
  customerEditable: boolean
  /**
   * O comprador pediu a exclusão (LGPD): ficaram só os dados que a lei exige,
   * e CPF/CNPJ e endereços aparecem só para o dono e os administradores.
   */
  buyerDataRestricted: boolean
  items: OrderItem[]
  /** Pedido de canal: tarifas (centavos) e comprador como o canal informou. */
  channelFees: { saleFee: number; shippingCost: number } | null
  /** Recebimento pelo canal: líquido e quando o dinheiro fica disponível. */
  payout: {
    net: number
    releaseDate: string | null
    released: boolean
    /** Estornado ao comprador pelo canal (0 sem estorno). */
    refunded: number
  } | null
  channelBuyer: { externalId: string; nickname: string | null } | null
  shipment: OrderShipment | null
  /** Outros pedidos do mesmo carrinho do canal (vazio fora de carrinho). */
  group: OrderSummary[]
  itemsTotal: number
  shippingPrice: number
  discount: number
  total: number
  notes: string | null
  statusHistory: Array<{
    status: OrderStatus
    at: string
    userId: string | null
    note: string | null
  }>
  paidAt: string | null
  shippedAt: string | null
  deliveredAt: string | null
  cancelledAt: string | null
  returnedAt: string | null
  /** Baixa no estoque depois do pagamento; null antes de pagar. */
  stockStatus: OrderStockStatus | null
  /** O que faltou quando `stockStatus` é `insufficient`. */
  stockShortages: OrderStockShortage[]
  cancelReason: 'out_of_stock' | null
  /** Devolução do dinheiro ao cliente: a fazer (pendente) ou feita. */
  refundStatus: 'pending' | 'refunded' | null
  /** Reembolso registrado pelo vendedor. */
  refund: {
    /** Centavos. */
    amount: number
    method: PaymentMethod
    refundedAt: string
    note: string | null
  } | null
  /** Como o cliente pagou (pedido manual; null: não informado). */
  paymentMethod: PaymentMethod | null
  /** Venda presencial (pedido manual). */
  inPerson?: boolean
  version: number
  createdAt: string
  updatedAt: string
}

/** Ordenação dos pedidos ("-" = decrescente). */
export type OrderSort =
  | 'number'
  | '-number'
  | 'customer'
  | '-customer'
  | 'total'
  | '-total'
  /** Prazo de despacho: o que vence primeiro (sem prazo no fim). */
  | 'deadline'
  | '-deadline'

export interface ListOrdersParams {
  search?: string
  sort?: OrderSort
  status?: OrderStatus
  channel?: OrderChannel
  /** Conta do canal (no ML, o user_id); vai junto com `channel`. */
  account?: string
  /** Só o que o vendedor despacha (sem os pedidos do Full). */
  dispatch?: boolean
  /** Situação da NF-e ("none": sem nota). */
  invoice?: OrderInvoiceFilter
  /** Só os pedidos com reembolso pendente. */
  refund?: 'pending'
  /** AAAA-MM-DD (fuso de Brasília). */
  from?: string
  to?: string
  page?: number
  pageSize?: number
}

/** pdf: impressora comum; zpl: impressora térmica (Zebra). */
export type LabelFormat = 'pdf' | 'zpl'

export interface LabelFile {
  filename: string
  contentType: string
  base64: string
}

export interface CreateOrderInput extends RecipientInput {
  items: Array<{ variantId: string; quantity: number; unitPrice?: number }>
  shippingPrice?: number
  discount?: number
  notes?: string
  /** Pagamento já recebido: nasce pago e baixa o estoque. */
  paid?: boolean
  /** Como o cliente pagou (com paid). */
  paymentMethod?: PaymentMethod
  /** Venda presencial (no balcão): a NF-e sai com presença 1. */
  inPerson?: boolean
}

/** Produto que pode entrar num pedido (busca do catálogo, com kits). */
export interface SellableVariant {
  variantId: string
  productId: string
  productName: string
  sku: string
  kind: 'standard' | 'kit'
  attributes: VariantAttribute[]
  price: number | null
  imageUrl: string | null
}

function queryString(params: object): string {
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') qs.set(key, String(value))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

export const ordersApi = {
  list: (params: ListOrdersParams, signal?: AbortSignal) =>
    api<OrderPage>(`/orders${queryString(params)}`, { signal }),

  get: (id: string, signal?: AbortSignal) =>
    api<OrderDetail>(`/orders/${encodeURIComponent(id)}`, { signal }),

  create: (input: CreateOrderInput) => api<OrderDetail>('/orders', { method: 'POST', body: input }),

  updateCustomer: (id: string, input: RecipientInput & { version: number }) =>
    api<OrderDetail>(`/orders/${encodeURIComponent(id)}/customer`, { method: 'PUT', body: input }),

  /** Troca a forma de pagamento antes de emitir a nota (vai para o tPag). */
  /** Indica em quais produtos fica o desconto do pedido (centavos, na ordem dos itens). */
  updateItemDiscounts: (id: string, input: { discounts: number[]; version: number }) =>
    api<OrderDetail>(`/orders/${encodeURIComponent(id)}/item-discounts`, {
      method: 'PUT',
      body: input,
    }),
  updatePaymentMethod: (id: string, input: { paymentMethod: PaymentMethod; version: number }) =>
    api<OrderDetail>(`/orders/${encodeURIComponent(id)}/payment-method`, {
      method: 'PUT',
      body: input,
    }),

  /** Empresa pelo CNPJ (14 dígitos). */
  lookupCnpj: (cnpj: string) => api<CnpjCompany>(`/orders/cnpj/${cnpj}`),

  /** Endereço pelo CEP (8 dígitos). */
  lookupPostalCode: (zipCode: string, signal?: AbortSignal) =>
    api<PostalCodeAddress>(`/orders/postal-codes/${zipCode}`, { signal }),

  changeStatus: (
    id: string,
    input: { status: OrderStatus; version: number; note?: string; paymentMethod?: PaymentMethod },
  ) =>
    api<OrderDetail>(`/orders/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: input,
    }),

  /** Registra que o dinheiro voltou ao cliente (pedido com reembolso pendente). */
  registerRefund: (
    id: string,
    input: { method: PaymentMethod; amount?: number; note?: string; version: number },
  ) =>
    api<OrderDetail>(`/orders/${encodeURIComponent(id)}/refund`, {
      method: 'POST',
      body: input,
    }),

  /** Liga ao catálogo um item do canal sem vínculo (e os do mesmo anúncio em outros pedidos). */
  linkItem: (id: string, index: number, variantId: string) =>
    api<OrderDetail & { linkedElsewhere: number }>(
      `/orders/${encodeURIComponent(id)}/items/${index}/link`,
      { method: 'POST', body: { variantId } },
    ),

  /** Etiquetas de envio do ML (até 50, da mesma conta), em base64. */
  shippingLabels: (input: { mlUserId: string; shipmentIds: string[]; format: LabelFormat }) =>
    api<LabelFile>('/mercadolivre/shipments/labels', { method: 'POST', body: input }),

  searchProducts: (search: string, signal?: AbortSignal) =>
    api<SellableVariant[]>(`/catalog/variants${queryString({ search, includeKits: true })}`, {
      signal,
    }),
}
