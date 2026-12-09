import { describe, expect, it } from 'vitest'
import { NAV_ITEMS, sectionFor } from './nav-items'

describe('sectionFor', () => {
  it('acha a seção pela rota, inclusive em telas internas', () => {
    expect(sectionFor('/')?.label).toBe('Visão geral')
    expect(sectionFor('/pedidos')?.label).toBe('Pedidos')
    expect(sectionFor('/pedidos/abc')?.label).toBe('Pedidos')
    expect(sectionFor('/anuncios/lote/1')?.label).toBe('Anúncios')
    expect(sectionFor('/empresa')?.label).toBe('Dados da empresa')
  })

  it('não confunde prefixos parecidos nem rotas desconhecidas', () => {
    expect(sectionFor('/pedidosx')).toBeUndefined()
    expect(sectionFor('/nada')).toBeUndefined()
  })

  it('cada item do menu aparece uma vez', () => {
    const routes = NAV_ITEMS.map((item) => item.to)
    expect(new Set(routes).size).toBe(routes.length)
  })
})
