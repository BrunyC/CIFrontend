import { useQueryClient } from '@tanstack/react-query'
import { Can } from '@/components/can'
import {
  Archive,
  ArchiveRestore,
  ChevronLeft,
  ChevronRight,
  Layers,
  LoaderCircle,
  Megaphone,
  Package,
  Plus,
  Search,
  TriangleAlert,
  Upload,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ColumnHeader } from '@/components/column-header'
import { EmptyFilterResult } from '@/components/empty-filter-result'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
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
import { toast } from 'sonner'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { ApiError } from '@/lib/api'
import { formatMoneyRange } from '@/lib/money'
import { useBulkCreate } from '@/features/listings/use-bulk-create'
import {
  catalogApi,
  type CatalogStatus,
  type ProductKind,
  type ProductSort,
  type ProductSummary,
} from './catalog-api'
import { catalogKeys, useProducts } from './use-catalog'

const PAGE_SIZE = 20
const EMPTY_SELECTION = new Map<string, string>()

type KindFilter = 'todos' | 'produtos' | 'kits'
const KIND_PARAM: Record<KindFilter, ProductKind | undefined> = {
  todos: undefined,
  produtos: 'standard',
  kits: 'kit',
}

type VariationsFilter = 'com' | 'sem'
const VARIATIONS_PARAM: Record<VariationsFilter, 'with' | 'without'> = {
  com: 'with',
  sem: 'without',
}
const DEFAULT_SORT: ProductSort = 'name'
const PRODUCT_SORTS: readonly string[] = [
  'name',
  '-name',
  'sku',
  '-sku',
  'price',
  '-price',
  'updatedAt',
  '-updatedAt',
]

export function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const status: CatalogStatus = params.get('situacao') === 'arquivados' ? 'archived' : 'active'
  const kindFilter = (params.get('tipo') as KindFilter | null) ?? 'todos'
  const variationsParam = params.get('variacoes')
  const variationsFilter =
    variationsParam === 'com' || variationsParam === 'sem' ? variationsParam : null
  const sortParam = params.get('ordem')
  /** Padrão: nome A → Z (fica fora da URL). */
  const sort: ProductSort =
    sortParam && PRODUCT_SORTS.includes(sortParam) ? (sortParam as ProductSort) : DEFAULT_SORT
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const [search, setSearch] = useState(params.get('busca') ?? '')
  const debouncedSearch = useDebouncedValue(search.trim())
  /**
   * Produtos marcados para ações em lote (vale entre páginas e filtros).
   * A seleção é de uma aba: trocar entre Ativos e Arquivados começa do zero.
   */
  const [selection, setSelection] = useState<{ status: CatalogStatus; items: Map<string, string> }>(
    { status, items: new Map() },
  )
  const selected = selection.status === status ? selection.items : EMPTY_SELECTION
  const setSelected = (items: Map<string, string>) => setSelection({ status, items })
  const bulk = useBulkCreate()
  const queryClient = useQueryClient()
  const [changingStatus, setChangingStatus] = useState(false)
  const [confirmArchive, setConfirmArchive] = useState(false)

  /** Arquiva (na aba Ativos) ou reativa (na aba Arquivados) os selecionados. */
  async function changeStatus() {
    const target: CatalogStatus = status === 'active' ? 'archived' : 'active'
    setChangingStatus(true)
    try {
      const result = await catalogApi.bulkStatus([...selected.keys()], target)
      await queryClient.invalidateQueries({ queryKey: catalogKeys.all })
      const verb = target === 'archived' ? 'arquivado' : 'reativado'
      const done =
        result.updated === 1 ? `1 produto ${verb}` : `${result.updated} produtos ${verb}s`
      if (result.failed.length === 0) {
        toast.success(done)
        setSelected(new Map())
      } else {
        toast.warning(`${done}, ${result.failed.length} não`, {
          description: result.failed
            .slice(0, 3)
            .map((f) => `${f.name ?? 'Produto'}: ${f.message}`)
            .join('\n'),
        })
        // Continuam selecionados só os que não mudaram.
        setSelected(new Map([...selected].filter(([id]) => result.failed.some((f) => f.id === id))))
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível alterar os produtos.')
    } finally {
      setChangingStatus(false)
    }
  }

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

  const query = useProducts({
    search: params.get('busca') ?? undefined,
    status,
    kind: KIND_PARAM[kindFilter] ?? undefined,
    variations: variationsFilter ? VARIATIONS_PARAM[variationsFilter] : undefined,
    sort,
    page,
    pageSize: PAGE_SIZE,
  })
  const data = query.data
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const filtered =
    !!params.get('busca') ||
    kindFilter !== 'todos' ||
    variationsFilter !== null ||
    status === 'archived'

  function clearFilters() {
    setSearch('')
    updateParams({ busca: null, tipo: null, variacoes: null })
  }

  const head = (
    <>
      <ColumnHeader
        label="Produto"
        sort={{ field: 'name', ascLabel: 'Nome A → Z', descLabel: 'Nome Z → A' }}
        currentSort={sort}
        onSortChange={(v) => updateParams({ ordem: v === DEFAULT_SORT ? null : v })}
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
        onSortChange={(v) => updateParams({ ordem: v === DEFAULT_SORT ? null : v })}
      />
      <ColumnHeader
        label="Variações"
        className="hidden md:table-cell"
        filter={{
          options: [
            { value: 'com', label: 'Com variações' },
            { value: 'sem', label: 'Sem variações' },
          ],
          value: variationsFilter,
          onChange: (v) => updateParams({ variacoes: v }),
        }}
      />
      <ColumnHeader
        label="Preço"
        className="pr-6 text-right"
        align="end"
        sort={{ field: 'price', ascLabel: 'Menor preço', descLabel: 'Maior preço' }}
        currentSort={sort}
        onSortChange={(v) => updateParams({ ordem: v === DEFAULT_SORT ? null : v })}
      />
    </>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Produtos"
        description="Cadastre seus produtos, variações e kits. O SKU liga cada produto aos anúncios dos canais."
        actions={
          <>
            <Can permission="products.import">
              <Button variant="outline" asChild>
                <Link to="/produtos/importar">
                  <Upload />
                  Importar planilha
                </Link>
              </Button>
            </Can>
            <Button variant="outline" asChild>
              <Link to="/produtos/novo?tipo=kit">
                <Layers />
                Novo kit
              </Link>
            </Button>
            <Button asChild>
              <Link to="/produtos/novo">
                <Plus />
                Novo produto
              </Link>
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <InputGroup className="sm:max-w-sm">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            placeholder="Buscar por nome, marca ou SKU"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar produtos"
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
            value={status === 'archived' ? 'arquivados' : 'ativos'}
            onValueChange={(v) => updateParams({ situacao: v === 'arquivados' ? v : null })}
          >
            <TabsList>
              <TabsTrigger value="ativos">Ativos</TabsTrigger>
              <TabsTrigger value="arquivados">Arquivados</TabsTrigger>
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
              : 'Não foi possível carregar os produtos.'}
          </AlertDescription>
        </Alert>
      ) : !data ? (
        <ProductsTableSkeleton />
      ) : data.items.length === 0 && !filtered ? (
        <EmptyCatalog />
      ) : (
        <>
          {selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-info/40 bg-accent px-4 py-2.5 text-sm">
              <span className="font-medium">
                {selected.size === 1
                  ? '1 produto selecionado'
                  : `${selected.size} produtos selecionados`}
              </span>
              <Button variant="ghost" size="sm" onClick={() => setSelected(new Map())}>
                Limpar seleção
              </Button>
              <div className="flex flex-wrap gap-2 sm:ml-auto">
                {status === 'active' ? (
                  <>
                    <Can permission="products.archive">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={changingStatus}
                        onClick={() => setConfirmArchive(true)}
                      >
                        {changingStatus ? <LoaderCircle className="animate-spin" /> : <Archive />}
                        Arquivar
                      </Button>
                    </Can>
                    <Button
                      size="sm"
                      disabled={bulk.starting}
                      onClick={() => void bulk.start([...selected.keys()])}
                    >
                      {bulk.starting ? <LoaderCircle className="animate-spin" /> : <Megaphone />}
                      Criar rascunhos de anúncio
                    </Button>
                  </>
                ) : (
                  <Can permission="products.archive">
                    <Button size="sm" disabled={changingStatus} onClick={() => void changeStatus()}>
                      {changingStatus ? (
                        <LoaderCircle className="animate-spin" />
                      ) : (
                        <ArchiveRestore />
                      )}
                      Reativar
                    </Button>
                  </Can>
                )}
              </div>
            </div>
          )}
          <AlertDialog open={confirmArchive} onOpenChange={setConfirmArchive}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {selected.size === 1
                    ? `Arquivar "${[...selected.values()][0]}"?`
                    : `Arquivar ${selected.size} produtos?`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  Os produtos saem da lista de ativos e deixam de ser sincronizados com os canais. O
                  histórico é mantido e você pode reativá-los quando quiser. Produtos usados em kits
                  ativos não são arquivados.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={() => void changeStatus()}>Arquivar</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <ProductsTable
            products={data.items}
            head={head}
            empty={
              <EmptyFilterResult
                message={
                  status === 'archived' &&
                  kindFilter === 'todos' &&
                  !variationsFilter &&
                  !params.get('busca')
                    ? 'Nenhum produto arquivado.'
                    : 'Nenhum produto encontrado com esses filtros.'
                }
                onClear={
                  kindFilter !== 'todos' || variationsFilter || params.get('busca')
                    ? clearFilters
                    : undefined
                }
              />
            }
            stale={query.isPlaceholderData}
            selected={selected}
            onSelectedChange={setSelected}
          />
          <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
            <span>
              {data.total} {data.total === 1 ? 'produto' : 'produtos'}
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
    </div>
  )
}

interface ProductsTableProps {
  products: ProductSummary[]
  /** Cabeçalhos das colunas (ordenação e filtros ficam na página). */
  head: ReactNode
  /** Mostrado no lugar das linhas quando os filtros não encontram nada. */
  empty: ReactNode
  stale: boolean
  /** Seleção para anunciar em lote; null esconde as caixas (ex.: arquivados). */
  selected: Map<string, string> | null
  onSelectedChange: (selected: Map<string, string>) => void
}

function ProductsTable({
  products,
  head,
  empty,
  stale,
  selected,
  onSelectedChange,
}: ProductsTableProps) {
  const navigate = useNavigate()
  const pageSelected = selected ? products.filter((p) => selected.has(p.id)).length : 0
  const allOnPage = pageSelected > 0 && pageSelected === products.length

  function toggle(product: ProductSummary, checked: boolean) {
    if (!selected) return
    const next = new Map(selected)
    if (checked) next.set(product.id, product.name)
    else next.delete(product.id)
    onSelectedChange(next)
  }

  function togglePage(checked: boolean) {
    if (!selected) return
    const next = new Map(selected)
    for (const p of products) {
      if (checked) next.set(p.id, p.name)
      else next.delete(p.id)
    }
    onSelectedChange(next)
  }

  return (
    <Card className={stale ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
      <CardContent className="px-0">
        <Table>
          <TableHeader>
            <TableRow>
              {selected && (
                <TableHead className="w-10 pl-6">
                  <Checkbox
                    checked={allOnPage ? true : pageSelected > 0 ? 'indeterminate' : false}
                    onCheckedChange={(c) => togglePage(c === true)}
                    aria-label="Selecionar todos desta página"
                  />
                </TableHead>
              )}
              {head}
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.length === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={100}>{empty}</TableCell>
              </TableRow>
            )}
            {products.map((p) => (
              <TableRow
                key={p.id}
                className="cursor-pointer"
                data-state={selected?.has(p.id) ? 'selected' : undefined}
                onClick={() => navigate(`/produtos/${p.id}`)}
              >
                {selected && (
                  <TableCell className="pl-6" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selected.has(p.id)}
                      onCheckedChange={(c) => toggle(p, c === true)}
                      aria-label={`Selecionar ${p.name}`}
                    />
                  </TableCell>
                )}
                <TableCell className={selected ? 'max-w-80' : 'max-w-80 pl-6'}>
                  <div className="flex items-center gap-3">
                    <ProductThumbnail url={p.imageUrl} alt={p.name} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/produtos/${p.id}`}
                          className="truncate font-medium hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {p.name}
                        </Link>
                        {p.kind === 'kit' && <Badge variant="secondary">Kit</Badge>}
                      </div>
                      {p.brand && (
                        <p className="truncate text-sm text-muted-foreground">{p.brand}</p>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="font-mono text-xs">
                  {p.skus[0] ?? '—'}
                  {p.variantCount > 1 && (
                    <span className="ml-1 font-sans text-muted-foreground">
                      +{p.variantCount - 1}
                    </span>
                  )}
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {p.variantCount === 1 ? '—' : p.variantCount}
                </TableCell>
                <TableCell className="pr-6 text-right whitespace-nowrap">
                  {formatMoneyRange(p.priceMin, p.priceMax)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function ProductsTableSkeleton() {
  return (
    <Card>
      <CardContent className="space-y-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </CardContent>
    </Card>
  )
}

function EmptyCatalog() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Package className="size-6" aria-hidden />
        </span>
        <div className="space-y-1">
          <p className="font-medium">Nenhum produto cadastrado</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Cadastre seus produtos com o mesmo SKU usado nos anúncios. Assim os pedidos dos canais
            baixam o estoque certo automaticamente.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Can permission="products.import">
            <Button variant="outline" asChild>
              <Link to="/produtos/importar">
                <Upload />
                Importar planilha
              </Link>
            </Button>
          </Can>
          <Button asChild>
            <Link to="/produtos/novo">
              <Plus />
              Cadastrar primeiro produto
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
