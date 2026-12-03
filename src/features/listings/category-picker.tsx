import { useQuery } from '@tanstack/react-query'
import { ChevronRight, LoaderCircle, Search } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { cn } from '@/lib/utils'
import { listingsApi } from './listings-api'

interface Props {
  /** Caminho da categoria atual (vazio se nenhuma). */
  path: string[]
  /** Texto inicial da busca (o título do anúncio). */
  title: string
  onSelect: (categoryId: string, path: string[]) => void
  /** Pendente para publicar: destaca a busca com borda vermelha. */
  invalid?: boolean
}

/** Categoria do ML: mostra a atual e sugere outras a partir de uma descrição do produto. */
export function CategoryPicker({ path, title, onSelect, invalid }: Props) {
  const [open, setOpen] = useState(path.length === 0)
  const [search, setSearch] = useState(title)
  const query = useDebouncedValue(search.trim(), 400)
  const suggestions = useQuery({
    queryKey: ['meli-category-suggest', query],
    queryFn: ({ signal }) => listingsApi.suggestCategories(query, signal),
    enabled: open && query.length >= 3,
    staleTime: 10 * 60_000,
  })

  return (
    <div className="space-y-3">
      {path.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 p-3">
          <Breadcrumb path={path} />
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen((o) => !o)}>
            {open ? 'Fechar' : 'Trocar categoria'}
          </Button>
        </div>
      )}

      {open && (
        <div className="space-y-2">
          <InputGroup>
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Descreva o produto, ex.: ventilador de mesa 30cm"
              aria-label="Buscar categoria"
              aria-invalid={invalid || undefined}
            />
            {suggestions.isFetching && (
              <InputGroupAddon align="inline-end">
                <LoaderCircle className="animate-spin" />
              </InputGroupAddon>
            )}
          </InputGroup>
          <ul className="divide-y rounded-lg border">
            {(suggestions.data ?? []).map((s) => (
              <li key={s.categoryId}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(s.categoryId, s.path)
                    setOpen(false)
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-accent',
                    s.path.join('>') === path.join('>') && 'bg-primary/5',
                  )}
                >
                  <Breadcrumb path={s.path} />
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
            {suggestions.data?.length === 0 && (
              <li className="px-3 py-4 text-sm text-muted-foreground">
                Nenhuma categoria encontrada. Tente descrever o produto de outro jeito.
              </li>
            )}
            {suggestions.isError && (
              <li className="px-3 py-4 text-sm text-destructive">
                Não foi possível consultar o Mercado Livre agora.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}

function Breadcrumb({ path }: { path: string[] }) {
  return (
    <span className="flex flex-wrap items-center gap-1 text-sm">
      {path.map((part, i) => (
        <span key={`${part}-${i}`} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="size-3 text-muted-foreground" />}
          <span className={i === path.length - 1 ? 'font-medium' : 'text-muted-foreground'}>
            {part}
          </span>
        </span>
      ))}
    </span>
  )
}
