/**
 * Novidades e próximos passos da plataforma, mostrados na Visão geral.
 * Atualizar a cada entrega que o vendedor percebe (mais recente primeiro) e
 * tirar de "Em breve" o que for entregue.
 */

export interface ReleaseNote {
  /** AAAA-MM-DD. */
  date: string
  title: string
  description: string
}

export type UpcomingStage = 'planned' | 'studying'

export interface UpcomingItem {
  title: string
  description: string
  stage: UpcomingStage
}

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    date: '2026-12-31',
    title: 'Visão geral de toda a operação',
    description:
      'Fila de pedidos com prazos de despacho, situação das integrações e primeiros passos para quem está começando.',
  },
  {
    date: '2026-12-28',
    title: 'Kits no Bling',
    description: 'Os kits de um SKU agora também vão para o Bling.',
  },
  {
    date: '2026-12-27',
    title: 'Nota de devolução de compra',
    description:
      'Devolva mercadoria ao fornecedor a partir do XML da nota de compra, com IPI, ST e FCP.',
  },
  {
    date: '2026-12-17',
    title: 'Integração com o Bling',
    description: 'Produtos, estoque e pedidos sincronizados com o ERP.',
  },
  {
    date: '2026-12-17',
    title: 'Nuvemshop completa',
    description: 'Pedidos, produtos e envios da loja virtual direto na plataforma.',
  },
  {
    date: '2026-12-15',
    title: 'Financeiro',
    description: 'Contas a pagar, fluxo de caixa, resultado do período e margem por canal.',
  },
  {
    date: '2026-12-15',
    title: 'Mensagens e reclamações do Mercado Livre',
    description: 'Responda compradores e acompanhe reclamações e mediações sem sair da plataforma.',
  },
]

export const UPCOMING: UpcomingItem[] = [
  {
    title: 'Emissão da NF-e na SEFAZ',
    description: 'Notas autorizadas de verdade, com o certificado digital da empresa.',
    stage: 'planned',
  },
  {
    title: 'Nota fiscal enviada ao Mercado Livre',
    description: 'A nota vai sozinha para o pedido e libera a etiqueta do Mercado Envios.',
    stage: 'planned',
  },
  {
    title: 'Cobrança pela plataforma',
    description: 'Link de pagamento e Pix com QR Code para vendas do balcão e do WhatsApp.',
    stage: 'planned',
  },
  {
    title: 'Inscrição estadual dos clientes',
    description: 'Contribuinte, isento ou não contribuinte, já preenchido na nota.',
    stage: 'planned',
  },
  {
    title: 'Shopee e TikTok Shop',
    description: 'Novos canais de venda no mesmo cadastro de produtos e estoque.',
    stage: 'studying',
  },
]
