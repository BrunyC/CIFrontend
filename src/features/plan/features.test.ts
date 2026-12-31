import { describe, expect, it } from 'vitest'
import type { Me } from '@/features/auth/auth-api'
import { hasFeature } from './features'

const me = (features?: string[]): Me => ({
  user: { id: 'u', name: 'Ana', email: 'ana@loja.test', role: 'owner' },
  tenant: { id: 't', name: 'Loja', features },
})

describe('recursos personalizados', () => {
  it('só com o recurso ligado para a empresa', () => {
    expect(hasFeature(me(['menu-producao']), 'menu-producao')).toBe(true)
    expect(hasFeature(me(['menu-producao']), 'outro')).toBe(false)
    expect(hasFeature(me(), 'menu-producao')).toBe(false)
    expect(hasFeature(null, 'menu-producao')).toBe(false)
  })
})
