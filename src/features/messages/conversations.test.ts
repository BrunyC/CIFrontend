import { describe, expect, it } from 'vitest'
import type { ConversationMessage } from './messages-api'
import {
  conversationPath,
  dayLabel,
  fileSize,
  messageProblem,
  messageStatusLabel,
} from './conversations'

function message(changes: Partial<ConversationMessage>): ConversationMessage {
  return {
    messageId: 'a',
    fromSeller: true,
    text: 'Oi',
    status: 'available',
    moderationStatus: null,
    moderationReason: null,
    createdAt: '2026-12-14T12:00:00Z',
    readAt: null,
    attachments: [],
    ...changes,
  }
}

describe('messageStatusLabel', () => {
  it('normal não mostra nada', () => {
    expect(messageStatusLabel(message({}))).toBeNull()
  })

  it('em revisão e recusada com o motivo traduzido', () => {
    expect(messageStatusLabel(message({ status: 'pending_review' }))).toBe(
      'Em revisão pelo Mercado Livre',
    )
    expect(
      messageStatusLabel(message({ status: 'rejected', moderationReason: 'PERSONAL_DATA' })),
    ).toBe('Recusada pelo Mercado Livre (dados pessoais)')
    expect(messageStatusLabel(message({ status: 'moderated' }))).toBe('Recusada pelo Mercado Livre')
  })
})

describe('messageProblem', () => {
  it('normal passa', () => {
    expect(messageProblem('Já enviamos seu pedido!', 350)).toBeNull()
  })

  it('vazia, longa e com e-mail', () => {
    expect(messageProblem('  ', 350)).toBe('Escreva a mensagem')
    expect(messageProblem('a'.repeat(351), 350)).toBe('Use no máximo 350 caracteres')
    expect(messageProblem('fale em a@b.com', 350)).toMatch(/e-mail/)
  })
})

describe('dayLabel', () => {
  const now = new Date(2026, 11, 14, 15, 0)

  it('hoje, ontem e data', () => {
    expect(dayLabel(new Date(2026, 11, 14, 8, 0).toISOString(), now)).toBe('Hoje')
    expect(dayLabel(new Date(2026, 11, 13, 23, 0).toISOString(), now)).toBe('Ontem')
    expect(dayLabel(new Date(2026, 11, 10, 9, 0).toISOString(), now)).toBe('10/12')
    expect(dayLabel(new Date(2025, 11, 10, 9, 0).toISOString(), now)).toBe('10/12/2025')
  })
})

describe('fileSize', () => {
  it('KB e MB', () => {
    expect(fileSize(null)).toBeNull()
    expect(fileSize(100)).toBe('1 KB')
    expect(fileSize(120 * 1024)).toBe('120 KB')
    expect(fileSize(2.5 * 1024 * 1024)).toBe('2,5 MB')
  })
})

describe('conversationPath', () => {
  it('abre a aba Pós-venda na conversa', () => {
    expect(conversationPath('abc')).toBe('/mensagens?aba=pos-venda&conversa=abc')
  })
})
