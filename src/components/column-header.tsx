import { ArrowDown, ArrowUp, Check, ChevronsUpDown, Filter } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { TableHead } from '@/components/ui/table'
import { cn } from '@/lib/utils'

export interface ColumnSort {
  /** Valor do parâmetro para crescente (ex.: "title"); decrescente = "-title". */
  field: string
  /** Rótulos das duas direções (ex.: "A → Z" e "Z → A"), usados na dica do botão. */
  ascLabel: string
  descLabel: string
}

export interface ColumnFilterOption {
  value: string
  label: ReactNode
  disabled?: boolean
}

export interface ColumnFilter {
  options: ColumnFilterOption[]
  /** null = todos. */
  value: string | null
  onChange: (value: string | null) => void
  allLabel?: string
}

interface ColumnHeaderProps {
  label: string
  className?: string
  align?: 'start' | 'end'
  sort?: ColumnSort
  /** Ordenação atual da lista (ex.: "-price"). */
  currentSort?: string | null
  onSortChange?: (sort: string) => void
  filter?: ColumnFilter
  /** Filtro com conteúdo próprio (ex.: intervalo de datas). */
  customFilter?: { active: boolean; content: ReactNode }
}

/**
 * Cabeçalho de coluna, como numa planilha. Clicar no nome ordena pela coluna
 * (crescente na primeira vez; depois alterna). O funil ao lado abre o filtro.
 */
export function ColumnHeader({
  label,
  className,
  align = 'start',
  sort,
  currentSort,
  onSortChange,
  filter,
  customFilter,
}: ColumnHeaderProps) {
  const [open, setOpen] = useState(false)
  const direction =
    sort && currentSort === sort.field
      ? 'asc'
      : sort && currentSort === `-${sort.field}`
        ? 'desc'
        : null
  const filtered = (filter?.value ?? null) !== null || !!customFilter?.active
  const hasFilter = !!filter || !!customFilter

  if (!sort && !hasFilter) {
    return <TableHead className={className}>{label}</TableHead>
  }

  function chooseFilter(value: string | null) {
    filter?.onChange(value)
    setOpen(false)
  }

  const next = direction === 'asc' ? 'desc' : 'asc'

  const sortButton = sort && (
    <button
      type="button"
      onClick={() => onSortChange?.(next === 'asc' ? sort.field : `-${sort.field}`)}
      className={cn(
        'inline-flex min-h-6 items-center gap-1 rounded-md px-2 py-1 font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        direction && 'text-primary',
        align === 'end' && 'flex-row-reverse',
      )}
      title={`Ordenar: ${next === 'asc' ? sort.ascLabel : sort.descLabel}`}
      aria-label={`${label}: ordenar ${next === 'asc' ? sort.ascLabel : sort.descLabel}`}
    >
      {label}
      {direction === 'asc' ? (
        <ArrowUp className="size-3.5" />
      ) : direction === 'desc' ? (
        <ArrowDown className="size-3.5" />
      ) : (
        <ChevronsUpDown className="size-3.5 opacity-50" />
      )}
    </button>
  )

  const filterPopover = hasFilter && (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex min-h-6 items-center gap-1 rounded-md px-2 py-1 font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
            filtered && 'text-primary',
            sort && 'px-1.5',
            align === 'end' && 'flex-row-reverse',
          )}
          title="Filtrar"
          aria-label={`${label}: filtrar`}
        >
          {!sort && label}
          <Filter className={cn('size-3.5', filtered ? 'fill-current' : 'opacity-50')} />
        </button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-60 p-1 text-sm">
        {filter && (
          <div role="group" aria-label="Filtrar">
            <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Filtrar</p>
            <OptionButton checked={filter.value === null} onClick={() => chooseFilter(null)}>
              {filter.allLabel ?? 'Todos'}
            </OptionButton>
            {filter.options.map((o) => (
              <OptionButton
                key={o.value}
                checked={filter.value === o.value}
                disabled={o.disabled}
                onClick={() => chooseFilter(o.value)}
              >
                {o.label}
              </OptionButton>
            ))}
          </div>
        )}
        {customFilter && (
          <div role="group" aria-label="Filtrar" className="px-2 pb-2">
            <p className="py-1.5 text-xs font-medium text-muted-foreground">Filtrar</p>
            {customFilter.content}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )

  return (
    <TableHead className={className}>
      <div className={cn('-mx-2 inline-flex items-center', align === 'end' && 'flex-row-reverse')}>
        {sortButton}
        {filterPopover}
      </div>
    </TableHead>
  )
}

function OptionButton({
  checked,
  disabled,
  onClick,
  children,
}: {
  checked: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={checked}
      disabled={disabled}
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-accent disabled:pointer-events-none disabled:opacity-50"
    >
      <span className="flex flex-1 items-center gap-2">{children}</span>
      {checked && <Check className="size-4" />}
    </button>
  )
}
