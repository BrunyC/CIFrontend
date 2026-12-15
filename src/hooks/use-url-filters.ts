import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useDebouncedValue } from './use-debounced-value'

/** Mudanças nos filtros da URL: null ou vazio tira o parâmetro. */
export type FilterChanges = Record<string, string | null>

/**
 * Aplica as mudanças nos parâmetros. Mudar um filtro volta para a primeira
 * página, exceto quando a mudança é a própria página ou um parâmetro de
 * `keepPageOn` (ex.: abrir uma conversa da lista não muda de página).
 */
export function applyFilterChanges(
  prev: URLSearchParams,
  changes: FilterChanges,
  keepPageOn: readonly string[] = [],
): URLSearchParams {
  const next = new URLSearchParams(prev)
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value)
    else next.delete(key)
  }
  const keepsPage = ['pagina', ...keepPageOn].some((key) => key in changes)
  if (!keepsPage) next.delete('pagina')
  return next
}

/**
 * Filtros, ordem e página guardados na URL (dá para voltar, recarregar e
 * mandar o link). Troca o histórico em vez de empilhar a cada clique.
 */
export function useUrlFilters(keepPageOn: readonly string[] = []) {
  const [params, setParams] = useSearchParams()
  const keepKey = keepPageOn.join(',')
  const update = useCallback(
    (changes: FilterChanges) =>
      setParams((prev) => applyFilterChanges(prev, changes, keepKey ? keepKey.split(',') : []), {
        replace: true,
      }),
    [setParams, keepKey],
  )
  return [params, update] as const
}

/**
 * Busca digitada que vai para a URL (`busca`) depois de uma pausa. O campo
 * responde na hora; a lista acompanha a URL.
 */
export function useUrlSearch(
  params: URLSearchParams,
  update: (changes: FilterChanges) => void,
  delayMs?: number,
) {
  const [search, setSearch] = useState(params.get('busca') ?? '')
  const debounced = useDebouncedValue(search.trim(), delayMs)
  // Lê a URL e o `update` do momento sem reagir a eles: só a busca digitada
  // dispara (limpar os filtros não pode trazer de volta a busca antiga).
  const sync = useEffectEvent((value: string) => {
    if (value !== (params.get('busca') ?? '')) update({ busca: value || null })
  })
  useEffect(() => sync(debounced), [debounced])
  return { search, setSearch, debounced }
}
