import type { Me } from './auth-api'
import { useAuth } from './use-auth'

/** Permissões extras do operador (mesmas chaves do backend). */
export const OPERATOR_PERMISSIONS = [
  'products.import',
  'products.archive',
  'orders.cancel',
  'invoices.issue',
  'finance.view',
  'listings.publish',
  'listings.close',
  'integrations.manage',
  'company.edit',
] as const

export type OperatorPermission = (typeof OPERATOR_PERMISSIONS)[number]

export const PERMISSION_LABELS: Record<OperatorPermission, { label: string; description: string }> =
  {
    'products.import': {
      label: 'Importar planilha de produtos',
      description: 'Cria e atualiza muitos produtos de uma vez.',
    },
    'products.archive': {
      label: 'Arquivar e reativar produtos',
      description: 'Inclui arquivar ou reativar vários de uma vez.',
    },
    'orders.cancel': {
      label: 'Cancelar pedidos',
      description: 'Devolve os itens ao estoque. Inclui registrar o reembolso ao cliente.',
    },
    'invoices.issue': {
      label: 'Emitir notas fiscais',
      description:
        'Emite a NF-e dos pedidos pagos (a nota não pode ser desfeita). Inclui baixar os XML do mês para o contador.',
    },
    'finance.view': {
      label: 'Ver o financeiro',
      description: 'Tarifas, valor líquido, recebimentos e exportação do extrato.',
    },
    'listings.publish': {
      label: 'Publicar anúncios',
      description: 'Coloca rascunhos à venda nos canais.',
    },
    'listings.close': {
      label: 'Remover anúncios dos canais',
      description: 'Encerra anúncios publicados (não dá para reativar).',
    },
    'integrations.manage': {
      label: 'Conectar e desconectar canais',
      description: 'Ex.: ligar ou desligar a conta do Mercado Livre.',
    },
    'company.edit': {
      label: 'Alterar os dados da empresa',
      description: 'Nome da loja, dados cadastrais, contato e endereço.',
    },
  }

/** Dono e administradores podem tudo; o operador, o que recebeu. */
export function can(me: Me | null, permission: OperatorPermission): boolean {
  if (!me) return false
  return (
    me.user.role === 'owner' ||
    me.user.role === 'admin' ||
    (me.user.permissions ?? []).includes(permission)
  )
}

export function useCan(permission: OperatorPermission): boolean {
  return can(useAuth().me, permission)
}
