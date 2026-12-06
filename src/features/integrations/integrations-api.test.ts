import { describe, expect, it } from 'vitest'
import { callbackMessage } from './integrations-api'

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
