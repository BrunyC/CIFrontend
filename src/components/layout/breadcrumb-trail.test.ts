import { describe, expect, it } from 'vitest'
import { breadcrumbTrail } from './breadcrumb-trail'

describe('breadcrumbTrail', () => {
  it('na tela da seção: só o nome, sem link', () => {
    expect(breadcrumbTrail('/pedidos', '', null)).toEqual([{ label: 'Pedidos' }])
  })

  it('em telas internas com nome fixo', () => {
    expect(breadcrumbTrail('/pedidos/novo', '', null)).toEqual([
      { label: 'Pedidos', to: '/pedidos' },
      { label: 'Novo pedido' },
    ])
    expect(breadcrumbTrail('/produtos/novo', '?tipo=kit', null)[1]).toEqual({ label: 'Novo kit' })
    expect(breadcrumbTrail('/anuncios/lote/abc', '', null)[1]).toEqual({
      label: 'Publicação em lote',
    })
  })

  it('no detalhe usa o nome informado pela tela', () => {
    expect(breadcrumbTrail('/pedidos/6a1b', '', '#37')).toEqual([
      { label: 'Pedidos', to: '/pedidos' },
      { label: '#37' },
    ])
  })

  it('enquanto o detalhe carrega mostra só a seção, com link', () => {
    expect(breadcrumbTrail('/produtos/6a1b', '', null)).toEqual([
      { label: 'Produtos', to: '/produtos' },
    ])
  })

  it('fora das seções conhecidas não mostra nada', () => {
    expect(breadcrumbTrail('/nada', '', null)).toEqual([])
  })
})
