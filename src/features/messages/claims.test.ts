import { describe, expect, it } from 'vitest'
import {
  claimActionLabel,
  claimMeliUrl,
  claimMessageProblem,
  claimOutcome,
  claimStageLabel,
  claimTypeLabel,
  closeReasonLabel,
  dueTone,
  expectedResolutionLabel,
  messageReceiver,
  proposalLabel,
  isSellerTurn,
  receiverRoleLabel,
  responsibleLabel,
  sellerActionsTitle,
  senderRoleLabel,
} from './claims'

describe('rótulos', () => {
  it('traduz os códigos conhecidos', () => {
    expect(claimTypeLabel('mediations')).toBe('Reclamação')
    expect(claimStageLabel('dispute')).toBe('Em mediação do Mercado Livre')
    expect(expectedResolutionLabel('refund')).toBe('Reembolso')
    expect(claimActionLabel('refund')).toBe('Devolver o dinheiro')
    expect(senderRoleLabel('complainant')).toBe('Comprador')
  })

  it('código novo aparece cru', () => {
    expect(claimTypeLabel('novo_tipo')).toBe('novo_tipo')
    expect(claimActionLabel('nova_acao')).toBe('nova_acao')
  })
})

describe('claimOutcome', () => {
  const closed = (benefited: string[]) => ({
    status: 'closed' as const,
    resolution: { reason: null, closedBy: null, benefited, date: null },
  })

  it('aberta não tem desfecho', () => {
    expect(claimOutcome({ status: 'opened', resolution: null })).toBeNull()
  })

  it('a favor de quem', () => {
    expect(claimOutcome(closed(['complainant']))).toBe('Encerrada a favor do comprador')
    expect(claimOutcome(closed(['respondent']))).toBe('Encerrada a seu favor')
    expect(claimOutcome(closed(['complainant', 'respondent']))).toBe('Encerrada com acordo')
    expect(claimOutcome(closed([]))).toBe('Encerrada')
  })
})

describe('dueTone', () => {
  const now = new Date('2026-12-15T12:00:00Z')

  it('vencido, menos de 24 h e com folga', () => {
    expect(dueTone('2026-12-15T11:00:00Z', now)).toBe('late')
    expect(dueTone('2026-12-16T10:00:00Z', now)).toBe('soon')
    expect(dueTone('2026-12-17T12:00:00Z', now)).toBe('ok')
  })
})

describe('claimMeliUrl', () => {
  it('abre a venda no ML', () => {
    expect(claimMeliUrl({ orderId: '2000020225306768' })).toBe(
      'https://www.mercadolivre.com.br/vendas/2000020225306768/detalhe',
    )
  })
})

describe('encerramento e vez', () => {
  it('traduz o motivo do encerramento e de quem é a vez', () => {
    expect(closeReasonLabel('payment_refunded')).toBe('Dinheiro devolvido ao comprador')
    expect(closeReasonLabel('motivo_novo')).toBe('motivo_novo')
    expect(responsibleLabel('seller')).toBe('Sua vez de agir')
    expect(responsibleLabel('mediator')).toBe('Aguardando o Mercado Livre')
    expect(responsibleLabel('respondent')).toBe('Sua vez de agir')
    expect(responsibleLabel('complainant')).toBe('Aguardando o comprador')
    expect(isSellerTurn('respondent')).toBe(true)
    expect(isSellerTurn('complainant')).toBe(false)
  })
})

describe('ações', () => {
  const act = (action: string) => ({ action, dueDate: null, mandatory: false })

  it('mensagem vai ao comprador antes da mediação e ao mediador nela', () => {
    expect(
      messageReceiver({
        status: 'opened',
        stage: 'claim',
        sellerActions: [act('send_message_to_complainant')],
      }),
    ).toBe('complainant')
    expect(
      messageReceiver({
        status: 'opened',
        stage: 'dispute',
        sellerActions: [act('send_message_to_complainant')],
      }),
    ).toBeNull()
    expect(
      messageReceiver({
        status: 'closed',
        stage: 'claim',
        sellerActions: [act('send_message_to_complainant')],
      }),
    ).toBeNull()
  })

  it('valida a mensagem', () => {
    expect(claimMessageProblem('  ')).toBe('Escreva a mensagem')
    expect(claimMessageProblem('a'.repeat(2001))).toBe('Use no máximo 2000 caracteres')
    expect(claimMessageProblem('Já enviei')).toBeNull()
  })

  it('descreve as propostas', () => {
    expect(
      proposalLabel({
        role: 'respondent',
        resolution: 'partial_refund',
        status: 'pending',
        percentage: 50,
        date: null,
      }),
    ).toBe('Você propôs reembolso parcial de 50% (aguardando resposta)')
    expect(
      proposalLabel({
        role: 'complainant',
        resolution: 'refund',
        status: 'rejected',
        percentage: null,
        date: null,
      }),
    ).toBe('O comprador pediu reembolso (recusada)')
  })
})

describe('mediação', () => {
  it('destinatário com Mercado Livre em maiúscula', () => {
    expect(receiverRoleLabel('mediator')).toBe('Mercado Livre')
    expect(receiverRoleLabel('complainant')).toBe('comprador')
    expect(receiverRoleLabel('respondent')).toBe('você')
  })

  it('só diz que o ML espera quando há ação obrigatória', () => {
    expect(sellerActionsTitle([{ mandatory: true }, { mandatory: false }])).toBe(
      'O Mercado Livre espera de você',
    )
    expect(sellerActionsTitle([{ mandatory: false }])).toBe('Se quiser, você ainda pode')
  })
})
