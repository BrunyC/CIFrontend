import { describe, expect, it } from 'vitest'
import {
  callbackMessage,
  checksSummary,
  nuvemshopCallbackMessage,
  blingCallbackMessage,
  timeAgo,
} from './integrations-api'

describe('callbackMessage', () => {
  it('conectado', () => {
    expect(callbackMessage('conectado', null)).toEqual({
      ok: true,
      message: 'Conta do Mercado Livre conectada.',
    })
  })

  it('cada motivo de erro tem sua mensagem', () => {
    for (const reason of [
      'denied',
      'invalid_state',
      'already_linked',
      'missing_permissions',
      'exchange_failed',
      'unavailable',
      'already_connected',
      'use_reconnect',
      'wrong_account',
    ]) {
      const result = callbackMessage('erro', reason)
      expect(result?.ok).toBe(false)
      expect(result?.message).not.toMatch(/Não foi possível conectar a conta/)
    }
  })

  it('motivo desconhecido e sem resultado', () => {
    expect(callbackMessage('erro', 'xyz')?.message).toMatch(/Não foi possível conectar/)
    expect(callbackMessage(null, null)).toBeNull()
  })
})

describe('conferências da conta', () => {
  const now = new Date('2026-12-10T12:00:00Z')
  it('tempo relativo', () => {
    expect(timeAgo('2026-12-10T11:59:40Z', now)).toBe('agora')
    expect(timeAgo('2026-12-10T11:48:00Z', now)).toBe('há 12 min')
    expect(timeAgo('2026-12-10T09:00:00Z', now)).toBe('há 3 h')
    expect(timeAgo('2026-12-09T10:00:00Z', now)).toBe('há 1 dia')
    expect(timeAgo('2026-12-07T10:00:00Z', now)).toBe('há 3 dias')
  })

  it('resumo', () => {
    expect(
      checksSummary(
        {
          ordersCheckedAt: '2026-12-10T11:50:00Z',
          itemsCheckedAt: '2026-12-10T09:00:00Z',
          itemsQueued: 5,
          missedFeedsCheckedAt: null,
          missedFeedsError: null,
          lastRecovery: { at: '2026-12-10T11:00:00Z', count: 2 },
          running: false,
        },
        now,
      ),
    ).toEqual([
      'Conferência: pedidos há 10 min · anúncios há 3 h (5 anúncios) · avisos perdidos ainda não',
      '2 avisos perdidos recuperados há 1 h',
    ])
  })
})

describe('nuvemshopCallbackMessage', () => {
  it('conectado, cada motivo de erro e motivo desconhecido', () => {
    expect(nuvemshopCallbackMessage('conectado', null)).toEqual({
      ok: true,
      message: 'Loja da Nuvemshop conectada.',
    })
    for (const reason of [
      'denied',
      'invalid_state',
      'already_linked',
      'exchange_failed',
      'unavailable',
    ]) {
      const result = nuvemshopCallbackMessage('erro', reason)
      expect(result?.ok).toBe(false)
      expect(result?.message).not.toMatch(/Não foi possível conectar a loja/)
    }
    expect(nuvemshopCallbackMessage('erro', 'xyz')?.message).toMatch(
      /Não foi possível conectar a loja/,
    )
    expect(nuvemshopCallbackMessage(null, null)).toBeNull()
  })
})

describe('blingCallbackMessage', () => {
  it('conectado, cada motivo de erro e motivo desconhecido', () => {
    expect(blingCallbackMessage('conectado', null)).toEqual({
      ok: true,
      message: 'Conta do Bling conectada.',
    })
    for (const reason of [
      'denied',
      'invalid_state',
      'already_linked',
      'no_refresh_token',
      'exchange_failed',
      'unavailable',
    ]) {
      const result = blingCallbackMessage('erro', reason)
      expect(result?.ok).toBe(false)
      expect(result?.message).not.toMatch(/Não foi possível conectar a conta do Bling/)
    }
    expect(blingCallbackMessage('erro', 'xyz')?.message).toMatch(
      /Não foi possível conectar a conta do Bling/,
    )
    expect(blingCallbackMessage(null, null)).toBeNull()
  })
})
