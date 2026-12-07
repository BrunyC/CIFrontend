import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  History,
  Info,
  Package,
  Plus,
  Search,
  TriangleAlert,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ColumnHeader } from '@/components/column-header'
import { EmptyFilterResult } from '@/components/empty-filter-result'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { StockKind, StockRow, StockSituation, StockSort } from './inventory-api'
import { StockHistorySheet } from './stock-history-sheet'
import { formatQuantity } from './stock-movement'
import { StockMovementDialog } from './stock-movement-dialog'
import { useStock } from './use-inventory'

const PAGE_SIZE = 50

type SituationFilter = 'todos' | 'com-estoque' | 'sem-estoque'
const SITUATION_PARAM: Record<SituationFilter, StockSituation | undefined> = {
  todos: undefined,
  'com-estoque': 'in_stock',
  'sem-estoque': 'out_of_stock',
}

type KindFilter = 'todos' | 'produtos' | 'kits'
const KIND_PARAM: Record<KindFilter, StockKind | undefined> = {
  todos: undefined,
  produtos: 'standard',
  kits: 'kit',
}

const DEFAULT_SORT: StockSort = 'name'
const STOCK_SORTS: readonly string[] = [
  'name',
  '-name',
  'sku',
  '-sku',
  'onHand',
  '-onHand',
  'available',
  '-available',
]

export function StockPage() {
  const [params, setParams] = useSearchParams()
  const situation = (params.get('situacao') as SituationFilter | null) ?? 'todos'
  const kindFilter = (params.get('tipo') as KindFilter | null) ?? 'todos'
  const sortParam = params.get('ordem')
  /** Padrão: produto A → Z (fica fora da URL). */
  const sort: StockSort =
    sortParam && STOCK_SORTS.includes(sortParam) ? (sortParam as StockSort) : DEFAULT_SORT
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const [search, setSearch] = useState(params.get('busca') ?? '')
  const debouncedSearch = useDebouncedValue(search.trim())
  const [moving, setMoving] = useState<StockRow | null>(null)
  const [historyOf, setHistoryOf] = useState<StockRow | null>(null)

  /** Atualiza os filtros na URL. Mudar filtro volta para a página 1. */
  function updateParams(changes: Record<string, string | null>) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        if (!('pagina' in changes)) next.delete('pagina')
        return next
      },
      { replace: true },
    )
  }

  // A busca digitada vai para a URL depois do debounce.
  useEffect(() => {
    if (debouncedSearch !== (params.get('busca') ?? '')) {
      updateParams({ busca: debouncedSearch || null })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só reage à busca
  }, [debouncedSearch])

  const query = useStock({
    search: params.get('busca') ?? undefined,
    situation: SITUATION_PARAM[situation],
    kind: KIND_PARAM[kindFilter],
    sort,
    page,
    pageSize: PAGE_SIZE,
  })
  const data = query.data
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const filtered = !!params.get('busca') || kindFilter !== 'todos' || situation !== 'todos'

  function changeSort(v: string) {
    updateParams({ ordem: v === DEFAULT_SORT ? null : v })
  }

  function clearFilters() {
    setSearch('')
    updateParams({ busca: null, tipo: null, situacao: null })
  }

  const head = (
    <>
      <ColumnHeader
        label="Produto"
        className="pl-6"
        sort={{ field: 'name', ascLabel: 'Nome A → Z', descLabel: 'Nome Z → A' }}
        currentSort={sort}
        onSortChange={changeSort}
        filter={{
          options: [
            { value: 'produtos', label: 'Produtos simples' },
            { value: 'kits', label: 'Kits' },
          ],
          value: kindFilter === 'todos' ? null : kindFilter,
          onChange: (v) => updateParams({ tipo: v }),
        }}
      />
      <ColumnHeader
        label="SKU"
        sort={{ field: 'sku', ascLabel: 'SKU A → Z', descLabel: 'SKU Z → A' }}
        currentSort={sort}
        onSortChange={changeSort}
      />
      <ColumnHeader
        label="Em estoque"
        className="text-right"
        align="end"
        sort={{ field: 'onHand', ascLabel: 'Menor saldo', descLabel: 'Maior saldo' }}
        currentSort={sort}
        onSortChange={changeSort}
      />
      <ColumnHeader
        label="Disponível"
        className="text-right"
        align="end"
        sort={{ field: 'available', ascLabel: 'Menor disponível', descLabel: 'Maior disponível' }}
        currentSort={sort}
        onSortChange={changeSort}
        filter={{
          options: [
            { value: 'com-estoque', label: 'Com estoque' },
            { value: 'sem-estoque', label: 'Sem estoque' },
          ],
          value: situation === 'todos' ? null : situation,
          onChange: (v) => updateParams({ situacao: v }),
        }}
      />
    </>
  )

  /** Abre a movimentação a partir do histórico (fecha o painel antes). */
  function moveFromHistory(row: StockRow) {
    setHistoryOf(null)
    setMoving(row)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Estoque"
        description="Saldo de cada SKU no depósito principal. É ele que os canais recebem como disponível para venda."
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <InputGroup className="sm:max-w-sm">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            placeholder="Buscar por produto ou SKU"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar no estoque"
          />
        </InputGroup>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Tabs
            value={kindFilter}
            onValueChange={(v) => updateParams({ tipo: v === 'todos' ? null : v })}
          >
            <TabsList>
              <TabsTrigger value="todos">Todos</TabsTrigger>
              <TabsTrigger value="produtos">Produtos</TabsTrigger>
              <TabsTrigger value="kits">Kits</TabsTrigger>
            </TabsList>
          </Tabs>
          <Tabs
            value={situation}
            onValueChange={(v) => updateParams({ situacao: v === 'todos' ? null : v })}
          >
            <TabsList>
              <TabsTrigger value="todos">
                Todos <Count value={data?.counts.all} />
              </TabsTrigger>
              <TabsTrigger value="com-estoque">
                Com estoque <Count value={data?.counts.inStock} />
              </TabsTrigger>
              <TabsTrigger value="sem-estoque">
                Sem estoque <Count value={data?.counts.outOfStock} />
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar o estoque.'}
          </AlertDescription>
        </Alert>
      ) : !data ? (
        <StockTableSkeleton />
      ) : data.items.length === 0 && !filtered ? (
        <EmptyStock />
      ) : (
        <>
          <StockTable
            rows={data.items}
            head={head}
            empty={
              <EmptyFilterResult
                message="Nenhum SKU encontrado com esses filtros."
                onClear={clearFilters}
              />
            }
            stale={query.isPlaceholderData}
            onMove={setMoving}
            onHistory={setHistoryOf}
          />
          <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
            <span>
              {formatQuantity(data.total)} {data.total === 1 ? 'SKU' : 'SKUs'}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={page <= 1}
                  onClick={() => updateParams({ pagina: String(page - 1) })}
                  aria-label="Página anterior"
                >
                  <ChevronLeft />
                </Button>
                <span>
                  Página {page} de {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={page >= totalPages}
                  onClick={() => updateParams({ pagina: String(page + 1) })}
                  aria-label="Próxima página"
                >
                  <ChevronRight />
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      <StockMovementDialog row={moving} onClose={() => setMoving(null)} />
      <StockHistorySheet
        row={historyOf}
        onClose={() => setHistoryOf(null)}
        onMove={moveFromHistory}
      />
    </div>
  )
}

function Count({ value }: { value: number | undefined }) {
  if (value === undefined) return null
  return <span className="text-muted-foreground tabular-nums">{formatQuantity(value)}</span>
}

interface StockTableProps {
  rows: StockRow[]
  /** Cabeçalhos das colunas (ordenação e filtros ficam na página). */
  head: ReactNode
  /** Mostrado no lugar das linhas quando os filtros não encontram nada. */
  empty: ReactNode
  stale: boolean
  onMove: (row: StockRow) => void
  onHistory: (row: StockRow) => void
}

function StockTable({ rows, head, empty, stale, onMove, onHistory }: StockTableProps) {
  return (
    <Card className={stale ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
      <CardContent className="px-0">
        <Table>
          <TableHeader>
            <TableRow>
              {head}
              <TableHead className="w-0 pr-6">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={100}>{empty}</TableCell>
              </TableRow>
            )}
            {rows.map((row) => {
              const isKit = row.kind === 'kit'
              return (
                <TableRow
                  key={row.variantId}
                  className={isKit ? undefined : 'cursor-pointer'}
                  onClick={isKit ? undefined : () => onHistory(row)}
                >
                  <TableCell className="max-w-80 pl-6">
                    <div className="flex items-center gap-3">
                      <ProductThumbnail url={row.imageUrl} alt={row.productName} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/produtos/${row.productId}`}
                            className="truncate font-medium hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {row.productName}
                          </Link>
                          {isKit && <Badge variant="secondary">Kit</Badge>}
                          {row.status === 'archived' && <Badge variant="outline">Arquivado</Badge>}
                        </div>
                        {row.label && (
                          <p className="truncate text-sm text-muted-foreground">{row.label}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{row.sku}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.onHand === null ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      formatQuantity(row.onHand)
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {isKit ? <KitAvailable row={row} /> : <Available value={row.available} />}
                  </TableCell>
                  <TableCell className="pr-6" onClick={(e) => e.stopPropagation()}>
                    {!isKit && (
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => onHistory(row)}
                          aria-label={`Histórico de ${row.sku}`}
                          title="Histórico"
                        >
                          <History />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => onMove(row)}>
                          <ArrowLeftRight />
                          Movimentar
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function Available({ value }: { value: number }) {
  return (
    <span className={cn('font-medium tabular-nums', value <= 0 && 'text-destructive')}>
      {formatQuantity(value)}
    </span>
  )
}

/** Disponível do kit, com os componentes que limitam a montagem. */
function KitAvailable({ row }: { row: StockRow }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-sm underline decoration-dotted underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={`Disponível do kit ${row.sku}: ${row.available}. Ver componentes`}
        >
          <Info className="size-3.5 text-muted-foreground" aria-hidden />
          <Available value={row.available} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 text-sm">
        <p className="mb-2 text-muted-foreground">
          Kits não têm estoque próprio: o disponível é quantos kits dá para montar com os
          componentes.
        </p>
        {row.components.length === 0 ? (
          <p>Este kit não tem componentes.</p>
        ) : (
          <ul className="space-y-1.5">
            {row.components.map((c) => {
              const kits = Math.floor(Math.max(0, c.available) / c.quantity)
              return (
                <li key={c.variantId} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate">
                    {c.quantity}× <span className="font-mono text-xs">{c.sku}</span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 text-xs tabular-nums',
                      kits === row.available ? 'font-medium' : 'text-muted-foreground',
                    )}
                  >
                    {formatQuantity(c.available)} disp. → {formatQuantity(kits)} kits
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}

function StockTableSkeleton() {
  return (
    <Card>
      <CardContent className="space-y-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </CardContent>
    </Card>
  )
}

function EmptyStock() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Package className="size-6" aria-hidden />
        </span>
        <div className="space-y-1">
          <p className="font-medium">Nenhum SKU no estoque</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Cada variação cadastrada em Produtos aparece aqui automaticamente. Cadastre seus
            produtos e registre a entrada da mercadoria.
          </p>
        </div>
        <Button asChild>
          <Link to="/produtos/novo">
            <Plus />
            Cadastrar produto
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}
