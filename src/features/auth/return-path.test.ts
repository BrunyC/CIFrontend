import { describe, expect, it } from 'vitest'
import { forgetReturn, rememberReturn, RETURN_MAX_AGE_MS, returnPathFor } from './return-path'

function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  }
}

describe('volta à tela depois da sessão expirada', () => {
  const now = 1_000_000

  it('a mesma pessoa volta à tela (com os filtros)', () => {
    const s = memoryStorage()
    rememberReturn('u1', '/pedidos?status=paid', now, s)
    expect(returnPathFor('u1', now + 60_000, s)).toBe('/pedidos?status=paid')
  })

  it('outra pessoa, tela antiga ou depois de sair: Visão geral', () => {
    const s = memoryStorage()
    rememberReturn('u1', '/nota-fiscal', now, s)
    expect(returnPathFor('u2', now, s)).toBeNull()
    expect(returnPathFor('u1', now + RETURN_MAX_AGE_MS + 1, s)).toBeNull()
    forgetReturn(s)
    expect(returnPathFor('u1', now, s)).toBeNull()
  })

  it('só guarda caminhos do próprio app', () => {
    const s = memoryStorage()
    for (const path of ['//outro.site', 'https://x.com', '/login', '/']) {
      rememberReturn('u1', path, now, s)
      expect(returnPathFor('u1', now, s)).toBeNull()
    }
    s.setItem('cardoso.returnAfterLogin', '{quebrado')
    expect(returnPathFor('u1', now, s)).toBeNull()
  })
})
