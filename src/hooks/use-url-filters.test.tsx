// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useSearchParams } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { applyFilterChanges, useUrlFilters, useUrlSearch } from './use-url-filters'

const q = (s: string) => new URLSearchParams(s)

describe('applyFilterChanges', () => {
  it('muda, tira vazios e volta para a primeira página', () => {
    const next = applyFilterChanges(q('status=pago&pagina=3&busca=caneca'), {
      status: 'enviado',
      busca: '',
      canal: null,
    })
    expect(next.toString()).toBe('status=enviado')
  })

  it('mantém a página ao trocar de página ou em parâmetro liberado', () => {
    expect(applyFilterChanges(q('pagina=2'), { pagina: '3' }).toString()).toBe('pagina=3')
    expect(applyFilterChanges(q('pagina=2'), { conversa: 'c1' }, ['conversa']).toString()).toBe(
      'pagina=2&conversa=c1',
    )
  })
})

function wrapper(url: string) {
  return ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  )
}

describe('useUrlFilters + useUrlSearch', () => {
  it('a busca vai para a URL depois da pausa e limpar não a traz de volta', () => {
    vi.useFakeTimers()
    const { result } = renderHook(
      () => {
        const [params, update] = useUrlFilters()
        const search = useUrlSearch(params, update, 300)
        const [current] = useSearchParams()
        return { update, search, url: current.toString() }
      },
      { wrapper: wrapper('/produtos?pagina=2&tipo=kit') },
    )
    expect(result.current.search.search).toBe('')

    act(() => result.current.search.setSearch(' caneca '))
    expect(result.current.url).toBe('pagina=2&tipo=kit')
    act(() => vi.advanceTimersByTime(300))
    expect(result.current.url).toBe('tipo=kit&busca=caneca')

    // Limpar filtros: a URL perde a busca e o campo também, sem voltar.
    act(() => {
      result.current.search.setSearch('')
      result.current.update({ busca: null, tipo: null })
    })
    act(() => vi.advanceTimersByTime(300))
    expect(result.current.url).toBe('')
    vi.useRealTimers()
  })
})
