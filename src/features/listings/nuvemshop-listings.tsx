import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CircleCheck,
  CircleOff,
  Clock,
  ExternalLink,
  EyeOff,
  LoaderCircle,
  RefreshCw,
  Search,
  Store,
  TriangleAlert,
  Upload,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Can } from '@/components/can'
import { EmptyFilterResult } from '@/components/empty-filter-result'
import { EmptyState } from '@/components/empty-state'
import { ListFooter } from '@/components/list-footer'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
import { useUrlFilters, useUrlSearch } from '@/hooks/use-url-filters'
import { ApiError } from '@/lib/api'
import { dateTime } from '@/lib/dates'
import { formatMoneyRange } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ChannelTabs } from './channel-tabs'
import {
  nuvemshopListingKeys,
  nuvemshopListingsApi,
  type NuvemshopListingRow,
  type NuvemshopListingStatus,
  type NuvemshopListingStatusFilter,
} from './nuvemshop-api'
import { NuvemshopPublishDialog } from './nuvemshop-publish-dialog'

const PAGE_SIZE = 25
const ALL_STORES = 'todas'

/** `?situacao=` da URL. */
const STATUS_PARAM: Record<string, NuvemshopListingStatusFilter> = {
  'na-fila': 'queued',
  'com-erro': 'error',
  desatualizados: 'outdated',
  publicados: 'published',
}
const STATUS_TABS: Array<{
  param: string | null
  filter: NuvemshopListingStatusFilter | 'all'
  label: string
}> = [
  { param: null, filter: 'all', label: 'Todos' },
  { param: 'na-fila', filter: 'queued', label: 'Na fila' },
  { param: 'com-erro', filter: 'error', label: 'Com erro' },
  { param: 'desatualizados', filter: 'outdated', label: 'Desatualizados' },
  { param: 'publicados', filter: 'published', label: 'Publicados' },
]

const rowKey = (r: Pick<NuvemshopListingRow, 'storeId' | 'productId'>) =>
  `${r.storeId}:${r.productId}`

/**
 * Anúncios da Nuvemshop: os produtos publicados em cada loja, com a
 * situação de cada um, e as ações em lote (publicar, atualizar, remover),
 * feitas em segundo plano.
 */
export function NuvemshopListings() {
  const [params, updateParams] = useUrlFilters()
  const { search, setSearch } = useUrlSearch(params, updateParams)
  const queryClient = useQueryClient()
  const statusParam = params.get('situacao')
  const status = STATUS_PARAM[statusParam ?? '']
  const storeId = params.get('loja') ?? undefined
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const [selected, setSelected] = useState<Map<string, NuvemshopListingRow>>(new Map())
  const [applying, setApplying] = useState(false)
  const [removeDialog, setRemoveDialog] = useState(false)
  const [publishDialog, setPublishDialog] = useState(false)

  const listQuery = {
    storeId,
    status,
    search: params.get('busca') || undefined,
    page,
    pageSize: PAGE_SIZE,
  }
  const query = useQuery({
    queryKey: nuvemshopListingKeys.list(listQuery),
    queryFn: ({ signal }) => nuvemshopListingsApi.list(listQuery, signal),
    placeholderData: keepPreviousData,
    // Fila andando: acompanha até esvaziar.
    refetchInterval: (q) => ((q.state.data?.counts.queued ?? 0) > 0 ? 3000 : false),
  })
  const data = query.data
  const stores = data?.stores ?? []
  const connectedStores = stores.filter((s) => s.connected)
  const filtered = !!(status || storeId || params.get('busca'))
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: nuvemshopListingKeys.all })
  }

  /** Põe os selecionados na fila, uma chamada por loja. */
  async function enqueue(action: 'publish' | 'remove') {
    setApplying(true)
    try {
      const byStore = new Map<string, string[]>()
      for (const row of selected.values()) {
        byStore.set(row.storeId, [...(byStore.get(row.storeId) ?? []), row.productId])
      }
      let queued = 0
      for (const [store, ids] of byStore) {
        const result =
          action === 'publish'
            ? await nuvemshopListingsApi.bulkPublish(store, ids)
            : await nuvemshopListingsApi.bulkRemove(store, ids)
        queued += result.queued
      }
      toast.success(
        action === 'publish'
          ? `${queued === 1 ? '1 produto' : `${queued} produtos`} na fila para atualizar na loja`
          : `${queued === 1 ? '1 produto' : `${queued} produtos`} na fila para remover da loja`,
      )
      setSelected(new Map())
      setRemoveDialog(false)
      refresh()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível enviar o pedido.')
    } finally {
      setApplying(false)
    }
  }

  function clearFilters() {
    setSearch('')
    updateParams({ situacao: null, loja: null, busca: null })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Anúncios"
        description="Seus anúncios nos canais de venda. Na Nuvemshop, cada produto publicado é um anúncio da sua loja."
        actions={
          <Can permission="listings.publish">
            <Button
              onClick={() => setPublishDialog(true)}
              disabled={connectedStores.length === 0}
              title={connectedStores.length === 0 ? 'Conecte uma loja em Integrações' : undefined}
            >
              <Upload />
              Publicar produtos
            </Button>
          </Can>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
        <ChannelTabs value="nuvemshop" />
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Situação</span>
          <Tabs
            value={statusParam && STATUS_PARAM[statusParam] ? statusParam : 'todos'}
            onValueChange={(v) => {
              setSelected(new Map())
              updateParams({ situacao: v === 'todos' ? null : v })
            }}
          >
            <TabsList aria-label="Situação">
              {STATUS_TABS.map((t) => (
                <TabsTrigger key={t.label} value={t.param ?? 'todos'}>
                  {t.label}
                  {data && ` (${data.counts[t.filter]})`}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </div>

      <Alert variant="info">
        <Store />
        <AlertDescription>
          Na Nuvemshop não há rascunho: publicar coloca o produto à venda na sua loja na hora. O
          estoque vai sozinho; quando o produto mudar no cadastro, ele aparece como{' '}
          <strong>Desatualizado</strong>: selecione e clique em Atualizar na loja.
        </AlertDescription>
      </Alert>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <InputGroup className="lg:max-w-xs">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            placeholder="Buscar por nome ou SKU"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar produtos publicados"
          />
        </InputGroup>
        {stores.length > 1 && (
          <Select
            value={storeId ?? ALL_STORES}
            onValueChange={(v) => {
              setSelected(new Map())
              updateParams({ loja: v === ALL_STORES ? null : v })
            }}
          >
            <SelectTrigger className="lg:w-64" aria-label="Filtrar por loja">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STORES}>Todas as lojas</SelectItem>
              {stores.map((s) => (
                <SelectItem key={s.storeId} value={s.storeId}>
                  {s.name}
                  {!s.connected && ' (desconectada)'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <div
        className={cn(
          'flex flex-wrap items-center gap-2 rounded-lg border px-4 py-2.5 text-sm transition-colors',
          selected.size > 0 ? 'border-info/40 bg-accent' : 'bg-muted/30',
        )}
      >
        {selected.size === 0 ? (
          <span className="mr-1 text-muted-foreground">
            Selecione produtos na lista para atualizar ou remover vários de uma vez
          </span>
        ) : (
          <>
            <span className="mr-1 font-medium">
              {selected.size === 1
                ? '1 produto selecionado'
                : `${selected.size} produtos selecionados`}
            </span>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Map())}>
              Limpar seleção
            </Button>
          </>
        )}
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          {applying && <LoaderCircle className="size-4 animate-spin self-center" />}
          <Can permission="listings.publish">
            <Button
              variant="outline"
              size="sm"
              disabled={applying || selected.size === 0}
              onClick={() => void enqueue('publish')}
            >
              <RefreshCw />
              Atualizar na loja
            </Button>
          </Can>
          <Can permission="listings.close">
            <Button
              variant="outline"
              size="sm"
              disabled={applying || selected.size === 0}
              onClick={() => setRemoveDialog(true)}
              className="text-destructive hover:text-destructive"
            >
              <CircleOff />
              Remover da loja
            </Button>
          </Can>
        </div>
      </div>

      {query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar os anúncios da Nuvemshop.'}
          </AlertDescription>
        </Alert>
      ) : !data ? (
        <Card>
          <CardContent className="space-y-3">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </CardContent>
        </Card>
      ) : data.counts.all === 0 && !filtered ? (
        connectedStores.length === 0 ? (
          <EmptyState
            icon={Store}
            title="Nenhuma loja da Nuvemshop conectada"
            actions={
              <Button asChild>
                <Link to="/integracoes">Ir para Integrações</Link>
              </Button>
            }
          >
            Conecte sua loja da Nuvemshop para publicar os produtos do catálogo nela.
          </EmptyState>
        ) : (
          <EmptyState
            icon={Upload}
            title="Nenhum produto publicado na Nuvemshop ainda"
            actions={
              <Can permission="listings.publish">
                <Button onClick={() => setPublishDialog(true)}>
                  <Upload />
                  Publicar produtos
                </Button>
              </Can>
            }
          >
            Escolha produtos do catálogo para colocá-los à venda na sua loja.
          </EmptyState>
        )
      ) : (
        <>
          <NuvemshopListingsTable
            rows={data.items}
            stale={query.isPlaceholderData}
            showStore={stores.length > 1}
            selected={selected}
            onSelectedChange={setSelected}
            empty={
              <EmptyFilterResult
                message="Nenhum produto encontrado com esses filtros."
                onClear={filtered ? clearFilters : undefined}
              />
            }
          />
          <ListFooter
            summary={`${data.total} ${data.total === 1 ? 'produto' : 'produtos'}`}
            page={page}
            totalPages={totalPages}
            onPageChange={(p) => updateParams({ pagina: p > 1 ? String(p) : null })}
          />
        </>
      )}

      <AlertDialog open={removeDialog} onOpenChange={(open) => !applying && setRemoveDialog(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Remover {selected.size === 1 ? '1 produto' : `${selected.size} produtos`} da loja?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Os produtos são apagados da Nuvemshop, com fotos e variações. O cadastro na plataforma
              continua e você pode publicar de novo quando quiser.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={applying}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={applying}
              onClick={(e) => {
                e.preventDefault()
                void enqueue('remove')
              }}
            >
              {applying && <LoaderCircle className="animate-spin" />}
              Remover da loja
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <NuvemshopPublishDialog
        open={publishDialog}
        onOpenChange={setPublishDialog}
        stores={connectedStores}
        defaultStoreId={storeId}
        onQueued={refresh}
      />
    </div>
  )
}

const STATUS_BADGE: Record<
  NuvemshopListingStatus,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
  queued: { label: 'Na fila', variant: 'secondary' },
  publishing: { label: 'Enviando', variant: 'secondary' },
  error: { label: 'Erro', variant: 'destructive' },
  outdated: { label: 'Desatualizado', variant: 'outline' },
  published: { label: 'Publicado', variant: 'default' },
}

export function NuvemshopStatusBadge({ row }: { row: NuvemshopListingRow }) {
  const info = STATUS_BADGE[row.status]
  const label = row.status === 'queued' && row.queued === 'remove' ? 'Removendo' : info.label
  return (
    <Badge variant={info.variant}>
      {row.status === 'publishing' ? (
        <LoaderCircle className="animate-spin" />
      ) : row.status === 'queued' ? (
        <Clock />
      ) : row.status === 'published' ? (
        <CircleCheck />
      ) : null}
      {label}
    </Badge>
  )
}

function NuvemshopListingsTable({
  rows,
  stale,
  showStore,
  selected,
  onSelectedChange,
  empty,
}: {
  rows: NuvemshopListingRow[]
  stale: boolean
  showStore: boolean
  selected: Map<string, NuvemshopListingRow>
  onSelectedChange: (selected: Map<string, NuvemshopListingRow>) => void
  empty: ReactNode
}) {
  const pageSelected = rows.filter((r) => selected.has(rowKey(r))).length
  const allOnPage = pageSelected > 0 && pageSelected === rows.length

  function toggle(row: NuvemshopListingRow, checked: boolean) {
    const next = new Map(selected)
    if (checked) next.set(rowKey(row), row)
    else next.delete(rowKey(row))
    onSelectedChange(next)
  }

  function togglePage(checked: boolean) {
    const next = new Map(selected)
    for (const r of rows) {
      if (checked) next.set(rowKey(r), r)
      else next.delete(rowKey(r))
    }
    onSelectedChange(next)
  }

  return (
    <Card className={cn('transition-opacity', stale && 'opacity-60')}>
      <CardContent className="px-0">
        <Table list>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10 pl-6">
                <Checkbox
                  checked={allOnPage ? true : pageSelected > 0 ? 'indeterminate' : false}
                  onCheckedChange={(c) => togglePage(c === true)}
                  disabled={rows.length === 0}
                  aria-label="Selecionar todos desta página"
                />
              </TableHead>
              <TableHead>Produto</TableHead>
              {showStore && <TableHead className="hidden md:table-cell">Loja</TableHead>}
              <TableHead className="hidden sm:table-cell">Preço</TableHead>
              <TableHead className="hidden sm:table-cell">Estoque</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead className="hidden lg:table-cell">Último envio</TableHead>
              <TableHead className="w-10 pr-6">
                <span className="sr-only">Ver na loja</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={100}>{empty}</TableCell>
              </TableRow>
            )}
            {rows.map((r) => {
              const name = r.productName ?? 'Produto excluído do catálogo'
              return (
                <TableRow
                  key={rowKey(r)}
                  data-state={selected.has(rowKey(r)) ? 'selected' : undefined}
                >
                  <TableCell className="pl-6">
                    <Checkbox
                      checked={selected.has(rowKey(r))}
                      onCheckedChange={(c) => toggle(r, c === true)}
                      aria-label={`Selecionar ${name}`}
                    />
                  </TableCell>
                  <TableCell className="max-w-96">
                    <div className="flex items-center gap-3">
                      <ProductThumbnail url={r.imageUrl} alt={name} />
                      <div className="min-w-0">
                        {r.productName ? (
                          <Link
                            to={`/produtos/${r.productId}`}
                            className="block truncate font-medium hover:underline"
                          >
                            {r.productName}
                          </Link>
                        ) : (
                          <span className="block truncate text-muted-foreground">{name}</span>
                        )}
                        <p className="truncate text-sm text-muted-foreground">
                          {r.skus[0] ?? '—'}
                          {r.skus.length > 1 && ` +${r.skus.length - 1}`}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  {showStore && (
                    <TableCell className="hidden md:table-cell">{r.storeName}</TableCell>
                  )}
                  <TableCell className="hidden sm:table-cell">
                    {formatMoneyRange(r.priceMin, r.priceMax)}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {r.stock ?? '—'}
                    {r.stockErrors > 0 && (
                      <span
                        className="ml-1 text-destructive"
                        title="A loja recusou o estoque de alguma variação: abra o produto para ver"
                      >
                        <TriangleAlert className="inline size-3.5" aria-label="Estoque recusado" />
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-1">
                      <NuvemshopStatusBadge row={r} />
                      {!r.visible && (
                        <Badge
                          variant="outline"
                          title="A página existe na loja, mas não aparece para os compradores"
                        >
                          <EyeOff />
                          Oculto
                        </Badge>
                      )}
                    </span>
                    {r.status === 'error' && r.error && (
                      <p className="mt-1 max-w-64 text-xs text-destructive">{r.error}</p>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">
                    {r.syncedAt ? dateTime.format(new Date(r.syncedAt)) : '—'}
                  </TableCell>
                  <TableCell className="pr-6">
                    {r.url && (
                      <Button asChild variant="ghost" size="icon-sm">
                        <a
                          href={r.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Ver ${name} na loja`}
                          title="Ver na loja"
                        >
                          <ExternalLink />
                        </a>
                      </Button>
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
