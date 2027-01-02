import { dateTime } from '@/lib/dates'
import { api } from '@/lib/api'
import type { OrderChannel } from '@/features/orders/orders-api'

export interface SalesTotals {
  /** Centavos. */
  revenue: number
  orders: number
  /** Centavos; 0 sem vendas. */
  averageTicket: number
}

export interface DailySales {
  /** AAAA-MM-DD (Brasília). */
  date: string
  revenue: number
  orders: number
}

export interface OrdersDashboard {
  today: SalesTotals
  /** Últimos 30 dias, hoje incluso. */
  period: SalesTotals
  /** Os 30 dias anteriores. */
  previousPeriod: SalesTotals
  /** 30 dias, do mais antigo a hoje. */
  daily: DailySales[]
  byChannel: Array<{ channel: OrderChannel; revenue: number; orders: number }>
  topProducts: Array<{
    productId: string | null
    name: string
    imageUrl: string | null
    quantity: number
    revenue: number
  }>
  attention: {
    toShip: number
    awaitingPayment: number
    stockShortage: number
    refundPending: number
    /** Contas a pagar (0 para quem não vê o financeiro). */
    expensesOverdue: number
    expensesDueToday: number
    /** Vendas canceladas no canal com a NF-e ainda autorizada. */
    cancelledWithInvoice: number
    /** Prazo aberto mais próximo para cancelar uma dessas notas (ISO). */
    cancelledInvoiceDeadline: string | null
  }
  /** Despacho pelo prazo do canal (pagos e não enviados, sem os do Full). */
  dispatch: {
    /** Prazo de despacho já passou. */
    overdue: number
    /** Prazo vence ainda hoje. */
    dueToday: number
    shippedToday: number
  }
}

export const dashboardKeys = {
  summary: ['orders-dashboard'] as const,
}

export const dashboardApi = {
  summary: (signal?: AbortSignal) => api<OrdersDashboard>('/orders/dashboard', { signal }),
}

/**
 * Variação percentual do período atual sobre o anterior. null quando não
 * houve nada no anterior (não dá para comparar).
 */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

export type AttentionTone = 'urgent' | 'warning' | 'info'

export interface AttentionItem {
  id: string
  label: string
  count: number
  to: string
  tone: AttentionTone
  /** Texto do selo no lugar da contagem (ex.: "85%"). */
  badge?: string
}

export interface AttentionSources {
  dashboard?: OrdersDashboard['attention']
  /** Pedidos com algo a corrigir para a nota + pendências da empresa. */
  invoiceOrders?: number
  /** Pedidos cancelados com a NF-e ainda autorizada (e dentro do prazo). */
  invoicesToCancel?: number
  /** Pedidos devolvidos sem nota de devolução. */
  returnsWithoutInvoice?: number
  /** Números de NF-e reservados que não viraram nota (inutilizar). */
  unusedInvoiceNumbers?: number
  companyIssues?: number
  /** Certificado A1 a enviar, vencido ou perto de vencer. */
  certificateIssues?: number
  productsFiscalPending?: number
  outOfStock?: number
  listingsReady?: number
  /** Anúncios publicados com envio (anúncio ou estoque) recusado pelo ML. */
  listingsRejected?: number
  /** Anúncios publicados alterados direto no ML (preço ou situação). */
  listingsChanged?: number
  /** Pedidos de dados de comprador (LGPD) a entregar (só quem altera a empresa vê). */
  privacyPending?: number
  /** Perguntas do ML sem resposta há 1 h ou mais (o ML conta na reputação). */
  staleQuestions?: number
}

/**
 * O que precisa da atenção do vendedor, do mais urgente ao informativo.
 * Só entra o que tem algo a fazer (contagem acima de zero). Pedidos a
 * despachar e canais desconectados têm bloco próprio na Visão geral.
 */
export function attentionItems(s: AttentionSources): AttentionItem[] {
  const items: AttentionItem[] = [
    {
      id: 'privacy',
      label: 'Pedidos de dados de comprador (LGPD) para entregar',
      count: s.privacyPending ?? 0,
      to: '/privacidade-dos-compradores',
      tone: 'urgent',
    },
    {
      id: 'questions-stale',
      label: 'Perguntas do Mercado Livre paradas há mais de 1 h',
      count: s.staleQuestions ?? 0,
      to: '/mensagens',
      tone: 'urgent',
    },
    {
      id: 'stock-shortage',
      label: 'Vendas sem estoque suficiente',
      count: s.dashboard?.stockShortage ?? 0,
      to: '/pedidos?status=paid',
      tone: 'urgent',
    },
    {
      id: 'expenses-overdue',
      label: 'Contas a pagar vencidas',
      count: s.dashboard?.expensesOverdue ?? 0,
      to: '/financeiro/contas-a-pagar?situacao=overdue',
      tone: 'urgent',
    },
    {
      id: 'expenses-today',
      label: 'Contas que vencem hoje',
      count: s.dashboard?.expensesDueToday ?? 0,
      to: '/financeiro/contas-a-pagar?situacao=open',
      tone: 'warning',
    },
    {
      id: 'refund',
      label: 'Reembolsos a devolver ao cliente',
      count: s.dashboard?.refundPending ?? 0,
      to: '/pedidos?reembolso=pendente',
      tone: 'warning',
    },
    {
      id: 'company',
      label: 'Dados da empresa faltando para a nota',
      count: s.companyIssues ?? 0,
      to: '/empresa',
      tone: 'warning',
    },
    {
      id: 'certificate',
      label: 'Certificado digital da nota para enviar ou renovar',
      count: s.certificateIssues ?? 0,
      to: '/nota-fiscal?aba=certificado',
      tone: 'warning',
    },
    {
      id: 'invoice-cancel',
      label: s.dashboard?.cancelledInvoiceDeadline
        ? `Pedidos cancelados com NF-e ativa (cancele até ${dateTime.format(new Date(s.dashboard.cancelledInvoiceDeadline))})`
        : 'Pedidos cancelados com NF-e ativa',
      count: s.invoicesToCancel ?? 0,
      to: '/nota-fiscal',
      tone: 'urgent',
    },
    {
      id: 'invoice-return',
      label: 'Pedidos devolvidos sem nota de devolução',
      count: s.returnsWithoutInvoice ?? 0,
      to: '/nota-fiscal',
      tone: 'warning',
    },
    {
      id: 'invoice-numbers',
      label: 'Números de NF-e sem nota para inutilizar',
      count: s.unusedInvoiceNumbers ?? 0,
      to: '/nota-fiscal?aba=numeracao',
      tone: 'warning',
    },
    {
      id: 'invoice',
      label: 'Pedidos com pendência para a nota',
      count: s.invoiceOrders ?? 0,
      to: '/nota-fiscal',
      tone: 'warning',
    },
    {
      id: 'listings-rejected',
      label: 'Anúncios com envio recusado pelo Mercado Livre',
      count: s.listingsRejected ?? 0,
      to: '/anuncios?status=publicados&situacao=recusados',
      tone: 'warning',
    },
    {
      id: 'listings-changed',
      label: 'Anúncios alterados direto no Mercado Livre',
      count: s.listingsChanged ?? 0,
      to: '/anuncios?status=publicados&situacao=alterados',
      tone: 'warning',
    },
    {
      id: 'fiscal',
      label: 'Produtos sem dados fiscais',
      count: s.productsFiscalPending ?? 0,
      to: '/nota-fiscal',
      tone: 'warning',
    },
    {
      id: 'out-of-stock',
      label: 'SKUs sem estoque',
      count: s.outOfStock ?? 0,
      to: '/estoque?situacao=sem-estoque',
      tone: 'info',
    },
    {
      id: 'listings-ready',
      label: 'Rascunhos de anúncio prontos para publicar',
      count: s.listingsReady ?? 0,
      to: '/anuncios?situacao=prontos',
      tone: 'info',
    },
    {
      id: 'awaiting-payment',
      label: 'Pedidos aguardando pagamento',
      count: s.dashboard?.awaitingPayment ?? 0,
      to: '/pedidos?status=pending_payment',
      tone: 'info',
    },
  ]
  return items.filter((i) => i.count > 0)
}

/** Teto "redondo" para a escala do gráfico (1, 2, 2,5, 5 × 10ⁿ). */
export function niceMax(value: number): number {
  if (value <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 2.5, 5, 10].find((m) => m * magnitude >= value) ?? 10
  return step * magnitude
}
