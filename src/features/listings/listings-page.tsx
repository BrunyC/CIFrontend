import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { Can } from '@/components/can'
import {
  ChevronDown,
  CircleOff,
  CircleDot,
  Info,
  LoaderCircle,
  Download,
  Megaphone,
  Package,
  Pause,
  PencilLine,
  Play,
  RefreshCw,
  Rocket,
  Ruler,
  Search,
  Table2,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ChannelBadge } from '@/components/channel-badge'
import { ColumnHeader } from '@/components/column-header'
import { EmptyFilterResult } from '@/components/empty-filter-result'
import { EmptyState } from '@/components/empty-state'
import { ListFooter } from '@/components/list-footer'
import { DateRangeFilter } from '@/components/date-range-filter'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
import { ApiError } from '@/lib/api'
import { SALES_CHANNEL_ORDER, SALES_CHANNELS, type SalesChannel } from '@/lib/sales-channels'
import { cn } from '@/lib/utils'
import { useUrlFilters, useUrlSearch } from '@/hooks/use-url-filters'
import { listingPriceLabel } from './listing-draft'
import { CategoryPicker } from './category-picker'
import {
  LISTING_TYPES,
  listingKeys,
  listingsApi,
  type BulkUpdateInput,
  type ListingRow,
  type ListingScope,
  type ListingSituation,
  type ListingSort,
  type ListingType,
  type ListingsQuery,
} from './listings-api'
import { ListingStatusBadge } from './listing-status-badge'
import { ReadinessBadge } from './readiness-badge'
import { BulkPublishDialog } from './bulk-publish-dialog'
import { ChannelTabs, SoonTag } from './channel-tabs'
import { NuvemshopListings } from './nuvemshop-listings'
import { listingChangedOnMl } from './ml-changes'
import { isReadyRow } from './publication'

const PAGE_SIZE = 25
const DEFAULT_SORT: ListingSort = 'title'
const ALL_CATEGORIES = 'todas'

const SITUATION_PARAM: Record<string, ListingSituation> = {
  prontos: 'ready',
  pendentes: 'pending',
  recusados: 'rejected',
  alterados: 'changed',
}

/** Filtros da aba Publicados (`?situacao=`): recusados ou alterados direto no ML. */
const PUBLISHED_SITUATIONS = ['recusados', 'alterados'] as const

/** Filtro de situação na aba Publicados (`?estado=`). */
const STATE_PARAM: Record<string, 'active' | 'paused' | 'closed'> = {
  ativos: 'active',
  pausados: 'paused',
  encerrados: 'closed',
}
const STATE_LABELS: Record<string, string> = {
  ativos: 'Publicados',
  pausados: 'Pausados',
  encerrados: 'Encerrados',
}

/** `?status=publicados` mostra os publicados; sem o parâmetro, os rascunhos. */
const SCOPE_PARAM: Record<string, ListingScope> = { publicados: 'published' }

/** Canal desta lista (a Nuvemshop tem a sua, em nuvemshop-listings). */
const CHANNEL: SalesChannel = 'mercadolivre'

/**
 * Anúncios por canal e status: rascunhos (ainda não estão no canal) ou
 * publicados. A tela deixa explícito o que se está vendo e já tem o lugar dos
 * outros canais.
 */
export function ListingsPage() {
  const [params] = useSearchParams()
  return params.get('canal') === 'nuvemshop' ? <NuvemshopListings /> : <MeliListings />
}

/** Anúncios do Mercado Livre: rascunhos e publicados. */
function MeliListings() {
  const [params, updateParams] = useUrlFilters()
  const { search, setSearch } = useUrlSearch(params, updateParams)
  const queryClient = useQueryClient()
  const scope: ListingScope = SCOPE_PARAM[params.get('status') ?? ''] ?? 'draft'
  const drafts = scope === 'draft'
  const situationParam = drafts
    ? (params.get('situacao') ?? 'todos')
    : (PUBLISHED_SITUATIONS.find((s) => s === params.get('situacao')) ?? 'todos')
  const categoryId = params.get('categoria') ?? undefined
  const bulkJobId = params.get('lote') ?? undefined
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const [selected, setSelected] = useState<Map<string, ListingRow>>(new Map())
  const [applying, setApplying] = useState(false)
  const [categoryDialog, setCategoryDialog] = useState(false)
  const [deleteDialog, setDeleteDialog] = useState(false)
  const [publishDialog, setPublishDialog] = useState(false)
  const [closeDialog, setCloseDialog] = useState(false)

  /** Padrão: título A → Z (fica fora da URL). */
  const sort: ListingSort = (params.get('ordem') as ListingSort | null) ?? DEFAULT_SORT
  const typeFilter = (params.get('tipo') as ListingType | null) ?? null
  const shippingFilter = params.get('frete')
  const stateFilter = drafts ? null : params.get('estado')
  const dateFrom = drafts ? null : params.get('de')
  const dateTo = drafts ? null : params.get('ate')
  const listQuery: ListingsQuery = {
    scope,
    sort,
    listingType: typeFilter ?? undefined,
    freeShipping:
      shippingFilter === 'gratis' ? true : shippingFilter === 'comprador' ? false : undefined,
    status: STATE_PARAM[stateFilter ?? ''],
    publishedFrom: dateFrom ? new Date(`${dateFrom}T00:00:00`).toISOString() : undefined,
    publishedTo: dateTo ? new Date(`${dateTo}T23:59:59.999`).toISOString() : undefined,
    search: params.get('busca') ?? undefined,
    situation: SITUATION_PARAM[situationParam],
    categoryId,
    bulkJobId,
    page,
    pageSize: PAGE_SIZE,
  }
  const query = useQuery({
    queryKey: listingKeys.list(listQuery),
    queryFn: ({ signal }) => listingsApi.list(listQuery, signal),
    placeholderData: keepPreviousData,
  })
  const data = query.data
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const filtered =
    !!params.get('busca') ||
    !!categoryId ||
    situationParam !== 'todos' ||
    !!typeFilter ||
    !!shippingFilter ||
    !!stateFilter ||
    !!dateFrom ||
    !!dateTo

  /** Tira todos os filtros (mantém a aba, a ordenação e o lote). */
  function clearFilters() {
    setSearch('')
    updateParams({
      busca: null,
      situacao: null,
      categoria: null,
      tipo: null,
      frete: null,
      estado: null,
      de: null,
      ate: null,
      canal: null,
    })
  }

  async function apply(changes: Omit<BulkUpdateInput, 'ids'>, label: string) {
    setApplying(true)
    try {
      const result = await listingsApi.bulkUpdate({
        ...changes,
        ids: [...selected.keys()],
      })
      await queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
      for (const id of selected.keys()) {
        void queryClient.invalidateQueries({
          queryKey: listingKeys.detail(id),
        })
      }
      if (result.failed.length === 0) {
        toast.success(
          result.updated === 1
            ? `${label}: 1 rascunho alterado`
            : `${label}: ${result.updated} rascunhos alterados`,
        )
        setSelected(new Map())
      } else {
        toast.warning(`${result.updated} alterados, ${result.failed.length} com erro`, {
          description: result.failed
            .slice(0, 3)
            .map((f) => `${f.title ?? 'Anúncio'}: ${f.message}`)
            .join('\n'),
        })
        // Mantém selecionados só os que falharam, para tentar de novo.
        setSelected(new Map([...selected].filter(([id]) => result.failed.some((f) => f.id === id))))
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível alterar os anúncios.')
    } finally {
      setApplying(false)
    }
  }

  /** Remove do ML os anúncios selecionados; os que falharem continuam selecionados. */
  async function closeSelected() {
    setApplying(true)
    const ids = [...selected.keys()]
    try {
      const result = await listingsApi.bulkClose(ids)
      for (const id of ids) void queryClient.invalidateQueries({ queryKey: listingKeys.detail(id) })
      await queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
      const done =
        result.closed === 1
          ? '1 anúncio removido do Mercado Livre'
          : `${result.closed} anúncios removidos do Mercado Livre`
      if (result.failed.length === 0) {
        toast.success(done)
        setSelected(new Map())
      } else {
        toast.warning(`${done}, ${result.failed.length} não`, {
          description: result.failed
            .slice(0, 3)
            .map((f) => `${f.title ?? 'Anúncio'}: ${f.message}`)
            .join('\n'),
        })
        setSelected(new Map([...selected].filter(([id]) => result.failed.some((f) => f.id === id))))
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível remover os anúncios.')
    } finally {
      setApplying(false)
    }
  }

  /** Pausa ou reativa no ML os anúncios selecionados; os que falharem continuam selecionados. */
  async function setStatusSelected(status: 'paused' | 'active') {
    setApplying(true)
    const ids = [...selected.keys()]
    try {
      const result =
        status === 'paused' ? await listingsApi.bulkPause(ids) : await listingsApi.bulkActivate(ids)
      for (const id of ids) void queryClient.invalidateQueries({ queryKey: listingKeys.detail(id) })
      await queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
      const verb = status === 'paused' ? 'pausado' : 'reativado'
      const done =
        result.updated === 1 ? `1 anúncio ${verb}` : `${result.updated} anúncios ${verb}s`
      if (result.failed.length === 0) {
        toast.success(done)
        setSelected(new Map())
      } else {
        toast.warning(`${done}, ${result.failed.length} não`, {
          description: result.failed
            .slice(0, 3)
            .map((f) => `${f.title ?? 'Anúncio'}: ${f.message}`)
            .join('\n'),
        })
        setSelected(new Map([...selected].filter(([id]) => result.failed.some((f) => f.id === id))))
      }
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Não foi possível alterar a situação dos anúncios.',
      )
    } finally {
      setApplying(false)
    }
  }

  /** Exclui os rascunhos selecionados; os que falharem continuam selecionados. */
  async function removeSelected() {
    setApplying(true)
    const ids = [...selected.keys()]
    try {
      const result = await listingsApi.bulkDelete(ids)
      for (const id of ids) queryClient.removeQueries({ queryKey: listingKeys.detail(id) })
      await queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
      const done =
        result.deleted === 1 ? '1 rascunho excluído' : `${result.deleted} rascunhos excluídos`
      if (result.failed.length === 0) {
        toast.success(done)
        setSelected(new Map())
      } else {
        toast.warning(`${done}, ${result.failed.length} não`, {
          description: result.failed
            .slice(0, 3)
            .map((f) => `${f.title ?? 'Anúncio'}: ${f.message}`)
            .join('\n'),
        })
        setSelected(new Map([...selected].filter(([id]) => result.failed.some((f) => f.id === id))))
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível excluir os rascunhos.')
    } finally {
      setApplying(false)
    }
  }

  const firstSelected = selected.values().next().value

  return (
    <div className="space-y-6">
      <PageHeader
        title="Anúncios"
        description="Seus anúncios nos canais de venda. Revise as pendências dos rascunhos e ajuste vários de uma vez."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/anuncios/tabelas-de-medidas">
                <Ruler />
                Tabelas de medidas
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/anuncios/importados">
                <Download />
                Anúncios do Mercado Livre
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/produtos">
                <Megaphone />
                Anunciar produtos
              </Link>
            </Button>
            {drafts && (
              <Button asChild>
                <Link to={gridLink(params)}>
                  <Table2 />
                  Preencher em grade
                </Link>
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
        <ChannelTabs value={CHANNEL} />
        <ScopeTabs
          label="Status"
          value={scope}
          onValueChange={(v) => {
            setSelected(new Map())
            updateParams({
              status: v === 'published' ? 'publicados' : null,
              situacao: null,
              categoria: null,
              estado: null,
              de: null,
              ate: null,
              ordem: null,
            })
          }}
        >
          <TabsTrigger value="draft">
            <PencilLine />
            Rascunhos{data && ` (${data.scopeCounts.draft})`}
          </TabsTrigger>
          <TabsTrigger value="published">
            <CircleDot />
            Publicados{data && ` (${data.scopeCounts.published})`}
          </TabsTrigger>
        </ScopeTabs>
      </div>

      {drafts ? (
        <Alert variant="info">
          <PencilLine />
          <AlertDescription>
            Você está vendo <strong>rascunhos</strong>: eles ainda não estão no{' '}
            {SALES_CHANNELS[CHANNEL].label} e ninguém pode vê-los ou comprá-los. Abra um rascunho
            pronto e clique em Publicar.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert variant="info">
          <CircleDot />
          <AlertDescription>
            Você está vendo anúncios <strong>publicados</strong> no {SALES_CHANNELS[CHANNEL].label}.
            O estoque vai sozinho; quando o produto ou o preço mudar, abra o anúncio e clique em
            Atualizar no Mercado Livre.
          </AlertDescription>
        </Alert>
      )}

      {bulkJobId && (
        <Alert variant="info">
          <Info />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            Mostrando só os rascunhos criados no lote.
            <Button variant="outline" size="sm" onClick={() => updateParams({ lote: null })}>
              Ver todos os rascunhos
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <InputGroup className="lg:max-w-xs">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            placeholder={drafts ? 'Buscar rascunhos pelo título' : 'Buscar anúncios pelo título'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={drafts ? 'Buscar rascunhos' : 'Buscar anúncios'}
          />
        </InputGroup>
        <Select
          value={categoryId ?? ALL_CATEGORIES}
          onValueChange={(v) => updateParams({ categoria: v === ALL_CATEGORIES ? null : v })}
        >
          <SelectTrigger className="lg:w-64" aria-label="Filtrar por categoria">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_CATEGORIES}>Todas as categorias</SelectItem>
            {categoryId && !data?.categories.some((c) => c.id === categoryId) && (
              <SelectItem value={categoryId}>{categoryId}</SelectItem>
            )}
            {data?.categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name} ({c.count})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {/* No celular a coluna Status some: o filtro dela vem para cá. */}
        {!drafts && (
          <Select
            value={stateFilter ?? 'todos'}
            onValueChange={(v) => updateParams({ estado: v === 'todos' ? null : v })}
          >
            <SelectTrigger className="sm:hidden" aria-label="Filtrar por status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os status</SelectItem>
              {Object.entries(STATE_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {!drafts &&
          (situationParam !== 'todos' ||
            !!data?.scopeCounts.rejected ||
            !!data?.scopeCounts.changed) && (
            <Tabs
              className="lg:ml-auto"
              value={situationParam}
              onValueChange={(v) => updateParams({ situacao: v === 'todos' ? null : v })}
            >
              <TabsList>
                <TabsTrigger value="todos">Todos</TabsTrigger>
                <TabsTrigger value="recusados">
                  Recusados pelo ML{data && ` (${data.scopeCounts.rejected})`}
                </TabsTrigger>
                <TabsTrigger value="alterados">
                  Alterados no ML{data && ` (${data.scopeCounts.changed})`}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        {drafts && (
          <Tabs
            className="lg:ml-auto"
            value={situationParam}
            onValueChange={(v) => updateParams({ situacao: v === 'todos' ? null : v })}
          >
            <TabsList>
              <TabsTrigger value="todos">Todos{data && ` (${data.counts.all})`}</TabsTrigger>
              <TabsTrigger value="prontos">Prontos{data && ` (${data.counts.ready})`}</TabsTrigger>
              <TabsTrigger value="pendentes">
                Com pendências{data && ` (${data.counts.pending})`}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}
      </div>

      {!drafts && (
        <div
          className={cn(
            'flex flex-wrap items-center gap-2 rounded-lg border px-4 py-2.5 text-sm transition-colors',
            selected.size > 0 ? 'border-info/40 bg-accent' : 'bg-muted/30',
          )}
        >
          <SelectionSummary
            count={selected.size}
            one="1 anúncio selecionado"
            many="anúncios selecionados"
            hint="Selecione anúncios na lista para pausar, reativar ou remover vários de uma vez"
            onClear={() => setSelected(new Map())}
          />
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            {applying && <LoaderCircle className="size-4 animate-spin self-center" />}
            <Can permission="listings.publish">
              <Button
                variant="outline"
                size="sm"
                disabled={applying || selected.size === 0}
                onClick={() => void setStatusSelected('paused')}
              >
                <Pause />
                Pausar
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={applying || selected.size === 0}
                onClick={() => void setStatusSelected('active')}
              >
                <Play />
                Reativar
              </Button>
            </Can>
            <Can permission="listings.close">
              <Button
                variant="outline"
                size="sm"
                disabled={applying || selected.size === 0}
                onClick={() => setCloseDialog(true)}
                className="text-destructive hover:text-destructive"
              >
                <CircleOff />
                Remover do Mercado Livre
              </Button>
            </Can>
          </div>
        </div>
      )}

      {drafts && (
        <div
          className={cn(
            'flex flex-wrap items-center gap-2 rounded-lg border px-4 py-2.5 text-sm transition-colors',
            selected.size > 0 ? 'border-info/40 bg-accent' : 'bg-muted/30',
          )}
        >
          <SelectionSummary
            count={selected.size}
            one="1 rascunho selecionado"
            many="rascunhos selecionados"
            hint="Selecione rascunhos na lista para alterar vários de uma vez"
            onClear={() => setSelected(new Map())}
          />
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            {applying && <LoaderCircle className="size-4 animate-spin self-center" />}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={applying || selected.size === 0}>
                  Tipo de anúncio
                  <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {LISTING_TYPES.map((t) => (
                  <DropdownMenuItem
                    key={t.value}
                    onSelect={() => void apply({ listingType: t.value }, t.label)}
                  >
                    {t.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={applying || selected.size === 0}>
                  Frete grátis
                  <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={() => void apply({ freeShipping: true }, 'Frete grátis ativado')}
                >
                  Ativar frete grátis
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => void apply({ freeShipping: false }, 'Frete grátis desativado')}
                >
                  Desativar frete grátis
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="outline"
              size="sm"
              disabled={applying || selected.size === 0}
              onClick={() => setCategoryDialog(true)}
            >
              Trocar categoria
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={applying || selected.size === 0}
              onClick={() => setDeleteDialog(true)}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 />
              Excluir
            </Button>
            <Can permission="listings.publish">
              <Button
                size="sm"
                disabled={applying || ![...selected.values()].some(isReadyRow)}
                title={
                  selected.size === 0 || [...selected.values()].some(isReadyRow)
                    ? undefined
                    : 'Nenhum dos selecionados está pronto para publicar'
                }
                onClick={() => setPublishDialog(true)}
              >
                <Rocket />
                Publicar
              </Button>
            </Can>
          </div>
        </div>
      )}

      {query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar os anúncios.'}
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
      ) : data.items.length === 0 && !filtered && !bulkJobId ? (
        !drafts ? (
          <EmptyState
            icon={Rocket}
            title="Nenhum anúncio publicado ainda"
            actions={
              <Button asChild>
                <Link to="/anuncios">
                  <PencilLine />
                  Ver rascunhos
                </Link>
              </Button>
            }
          >
            Abra um rascunho pronto e clique em Publicar para colocá-lo no{' '}
            {SALES_CHANNELS[CHANNEL].label}.
          </EmptyState>
        ) : (
          <EmptyState
            icon={Megaphone}
            title="Nenhum rascunho de anúncio ainda"
            actions={
              <Button asChild>
                <Link to="/produtos">
                  <Package />
                  Escolher produtos
                </Link>
              </Button>
            }
          >
            Selecione produtos na lista de Produtos e use "Criar rascunhos de anúncio" para criar
            vários de uma vez.
          </EmptyState>
        )
      ) : (
        <>
          <ListingsTable
            rows={data.items}
            stale={query.isPlaceholderData}
            showPublishedAt={!drafts}
            empty={
              <EmptyFilterResult
                message={
                  drafts
                    ? 'Nenhum rascunho encontrado com esses filtros.'
                    : 'Nenhum anúncio publicado encontrado com esses filtros.'
                }
                onClear={filtered ? clearFilters : undefined}
              />
            }
            head={
              <>
                <ColumnHeader
                  label="Anúncio"
                  sort={{ field: 'title', ascLabel: 'A → Z', descLabel: 'Z → A' }}
                  currentSort={sort}
                  onSortChange={(v) => updateParams({ ordem: v === DEFAULT_SORT ? null : v })}
                />
                <ColumnHeader
                  label="Canal"
                  className="hidden sm:table-cell"
                  filter={{
                    value: params.get('canal'),
                    onChange: (v) => updateParams({ canal: v }),
                    allLabel: 'Todos os canais',
                    options: SALES_CHANNEL_ORDER.map((id) => ({
                      value: id,
                      disabled: !SALES_CHANNELS[id].available,
                      label: (
                        <>
                          {SALES_CHANNELS[id].label}
                          {!SALES_CHANNELS[id].available && <SoonTag />}
                        </>
                      ),
                    })),
                  }}
                />
                <ColumnHeader
                  label="Categoria"
                  className="hidden lg:table-cell"
                  sort={{ field: 'categoryName', ascLabel: 'A → Z', descLabel: 'Z → A' }}
                  currentSort={sort}
                  onSortChange={(v) => updateParams({ ordem: v === DEFAULT_SORT ? null : v })}
                  filter={{
                    value: categoryId ?? null,
                    onChange: (v) => updateParams({ categoria: v }),
                    allLabel: 'Todas as categorias',
                    options: data.categories.map((c) => ({
                      value: c.id,
                      label: `${c.name} (${c.count})`,
                    })),
                  }}
                />
                <ColumnHeader
                  label="Tipo"
                  className="hidden md:table-cell"
                  filter={{
                    value: typeFilter,
                    onChange: (v) => updateParams({ tipo: v }),
                    options: LISTING_TYPES.map((t) => ({ value: t.value, label: t.label })),
                  }}
                />
                <ColumnHeader
                  label="Frete"
                  className="hidden md:table-cell"
                  filter={{
                    value: shippingFilter,
                    onChange: (v) => updateParams({ frete: v }),
                    options: [
                      { value: 'gratis', label: 'Grátis' },
                      { value: 'comprador', label: 'Pago pelo comprador' },
                    ],
                  }}
                />
                {!drafts && (
                  <ColumnHeader
                    label="Data"
                    className="hidden sm:table-cell"
                    sort={{
                      field: 'publishedAt',
                      ascLabel: 'Mais antigas primeiro',
                      descLabel: 'Mais recentes primeiro',
                    }}
                    currentSort={sort}
                    onSortChange={(v) => updateParams({ ordem: v === DEFAULT_SORT ? null : v })}
                    customFilter={{
                      active: !!dateFrom || !!dateTo,
                      content: (
                        <DateRangeFilter
                          from={dateFrom}
                          to={dateTo}
                          onChange={(from, to) => updateParams({ de: from, ate: to })}
                        />
                      ),
                    }}
                  />
                )}
                <ColumnHeader
                  label="Preço"
                  className="text-right max-sm:hidden"
                  align="end"
                  sort={{
                    field: 'price',
                    ascLabel: 'Menor preço primeiro',
                    descLabel: 'Maior preço primeiro',
                  }}
                  currentSort={sort}
                  onSortChange={(v) => updateParams({ ordem: v === DEFAULT_SORT ? null : v })}
                />
                <ColumnHeader
                  label="Status"
                  className="pr-6 max-sm:hidden"
                  align="end"
                  filter={
                    drafts
                      ? {
                          value: situationParam === 'todos' ? null : situationParam,
                          onChange: (v) => updateParams({ situacao: v }),
                          options: [
                            { value: 'prontos', label: 'Prontos' },
                            { value: 'pendentes', label: 'Com pendências' },
                          ],
                        }
                      : {
                          value: stateFilter,
                          onChange: (v) => updateParams({ estado: v }),
                          options: Object.entries(STATE_LABELS).map(([value, label]) => ({
                            value,
                            label,
                          })),
                        }
                  }
                />
              </>
            }
            selected={selected}
            onSelectedChange={setSelected}
          />
          <ListFooter
            summary={
              <>
                {data.total}{' '}
                {drafts
                  ? data.total === 1
                    ? 'rascunho'
                    : 'rascunhos'
                  : data.total === 1
                    ? 'anúncio publicado'
                    : 'anúncios publicados'}
              </>
            }
            page={page}
            totalPages={totalPages}
            onPageChange={(p) => updateParams({ pagina: String(p) })}
          />
        </>
      )}

      <BulkPublishDialog
        open={publishDialog}
        onOpenChange={setPublishDialog}
        rows={[...selected.values()]}
        onFinished={(failedIds) =>
          setSelected(new Map([...selected].filter(([id]) => failedIds.includes(id))))
        }
      />

      <AlertDialog open={closeDialog} onOpenChange={setCloseDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selected.size === 1
                ? 'Remover o anúncio selecionado do Mercado Livre?'
                : `Remover os ${selected.size} anúncios selecionados do Mercado Livre?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Os anúncios são encerrados no Mercado Livre: saem do ar e ninguém mais pode
              comprá-los. Pedidos já feitos não são afetados. O Mercado Livre não reativa anúncio
              encerrado: para vender de novo, crie um novo rascunho.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void closeSelected()}>
              Remover do Mercado Livre
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteDialog} onOpenChange={setDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selected.size === 1
                ? 'Excluir o rascunho selecionado?'
                : `Excluir os ${selected.size} rascunhos selecionados?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Os produtos não são afetados: você pode criar novos rascunhos quando quiser. Esta ação
              não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void removeSelected()}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CategoryDialog
        open={categoryDialog}
        onOpenChange={setCategoryDialog}
        count={selected.size}
        title={firstSelected?.title ?? ''}
        onConfirm={(id) => {
          setCategoryDialog(false)
          void apply({ categoryId: id }, 'Categoria trocada')
        }}
      />
    </div>
  )
}

interface ListingsTableProps {
  rows: ListingRow[]
  stale: boolean
  /** Cabeçalhos das colunas (com ordenação e filtros). */
  head: ReactNode
  /** Mostrado no lugar das linhas quando os filtros não encontram nada. */
  empty: ReactNode
  /** Coluna "Data" com a data de publicação (aba Publicados). */
  showPublishedAt?: boolean
  selected: Map<string, ListingRow>
  onSelectedChange: (selected: Map<string, ListingRow>) => void
}

/** Quantos itens estão marcados (ou a dica de como usar as ações em lote). */
function SelectionSummary({
  count,
  one,
  many,
  hint,
  onClear,
}: {
  count: number
  one: string
  many: string
  hint: string
  onClear: () => void
}) {
  if (count === 0) return <span className="mr-1 text-muted-foreground">{hint}</span>
  return (
    <>
      <span className="mr-1 font-medium">{count === 1 ? one : `${count} ${many}`}</span>
      <Button variant="ghost" size="sm" onClick={onClear}>
        Limpar seleção
      </Button>
    </>
  )
}

function ListingsTable({
  rows,
  stale,
  showPublishedAt = false,
  head,
  empty,
  selected,
  onSelectedChange,
}: ListingsTableProps) {
  const navigate = useNavigate()
  // Anúncio já encerrado no ML não tem ação em lote.
  const selectableRows = rows.filter(canSelect)
  const pageSelected = selectableRows.filter((r) => selected.has(r.id)).length
  const allOnPage = pageSelected > 0 && pageSelected === selectableRows.length

  function toggle(row: ListingRow, checked: boolean) {
    const next = new Map(selected)
    if (checked) next.set(row.id, row)
    else next.delete(row.id)
    onSelectedChange(next)
  }

  function togglePage(checked: boolean) {
    const next = new Map(selected)
    for (const r of selectableRows) {
      if (checked) next.set(r.id, r)
      else next.delete(r.id)
    }
    onSelectedChange(next)
  }

  return (
    <Card className={cn('transition-opacity xl:overflow-visible', stale && 'opacity-60')}>
      <CardContent className="px-0">
        <Table list>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10 pl-6">
                <Checkbox
                  checked={allOnPage ? true : pageSelected > 0 ? 'indeterminate' : false}
                  onCheckedChange={(c) => togglePage(c === true)}
                  disabled={selectableRows.length === 0}
                  aria-label="Selecionar todos desta página"
                />
              </TableHead>
              {head}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={100}>{empty}</TableCell>
              </TableRow>
            )}
            {rows.map((r) => {
              const ready = r.readiness?.ready ?? r.ready
              const blockers = r.readiness?.blockers ?? []
              const badges = (
                <>
                  {r.status !== 'draft' && <ListingStatusBadge status={r.status} />}
                  {r.status === 'draft' && (
                    <ReadinessBadge
                      ready={ready}
                      count={r.readiness ? blockers.length : r.blockerCount}
                    />
                  )}
                  {r.status !== 'draft' && r.publishError && (
                    <Badge
                      variant="outline"
                      className="border-warning text-warning-foreground"
                      title={r.publishError.message}
                    >
                      <TriangleAlert />
                      Incompleto
                    </Badge>
                  )}
                  {listingChangedOnMl(r.mlItems) && (
                    <Badge
                      variant="outline"
                      className="border-warning text-warning-foreground"
                      title="Preço ou situação mudou direto no Mercado Livre. Abra o anúncio para ver o que mudou."
                    >
                      <TriangleAlert />
                      Alterado no ML
                    </Badge>
                  )}
                  {r.mlOutdated && (
                    <Badge
                      variant="outline"
                      className="border-info text-info"
                      title="O produto ou o anúncio mudou depois do último envio. Abra o anúncio e clique em Atualizar no Mercado Livre."
                    >
                      <RefreshCw />
                      Desatualizado
                    </Badge>
                  )}
                </>
              )
              return (
                <TableRow
                  key={r.id}
                  className="cursor-pointer"
                  data-state={selected.has(r.id) ? 'selected' : undefined}
                  onClick={() => navigate(`/anuncios/${r.id}`)}
                >
                  <TableCell className="pl-6" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selected.has(r.id)}
                      onCheckedChange={(c) => toggle(r, c === true)}
                      disabled={!canSelect(r)}
                      title={canSelect(r) ? undefined : 'Já removido do Mercado Livre'}
                      aria-label={`Selecionar ${r.title}`}
                    />
                  </TableCell>
                  <TableCell className="max-w-96 max-sm:w-full max-sm:max-w-0 max-sm:pr-6">
                    <div className="flex items-center gap-3">
                      <ProductThumbnail url={r.imageUrl} alt={r.title} />
                      <div className="min-w-0">
                        <Link
                          to={`/anuncios/${r.id}`}
                          className="block truncate py-0.5 font-medium hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {r.title}
                        </Link>
                        <p className="truncate text-sm text-muted-foreground">
                          {r.mlItems.length > 0
                            ? `${r.mlItems[0].mlItemId}${r.mlItems.length > 1 ? ` +${r.mlItems.length - 1}` : ''}`
                            : r.sku}
                          <span className="md:hidden">
                            {r.freeShipping &&
                              (r.mlItems.length > 0 || r.sku ? ' · Frete grátis' : 'Frete grátis')}
                          </span>
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 sm:hidden">
                          <span className="text-sm font-medium tabular-nums">
                            {listingPriceLabel(r)}
                          </span>
                          {badges}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <ChannelBadge channel={CHANNEL} />
                  </TableCell>
                  <TableCell className="hidden max-w-48 truncate lg:table-cell">
                    {r.categoryName ?? <span className="text-muted-foreground">Sem categoria</span>}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{r.listingTypeName}</TableCell>
                  <TableCell className="hidden md:table-cell" title="Envio pelo Mercado Envios">
                    <ShippingLabel free={r.freeShipping} />
                  </TableCell>
                  {showPublishedAt && (
                    <TableCell className="hidden whitespace-nowrap sm:table-cell">
                      <PublishedAt value={r.publishedAt} />
                    </TableCell>
                  )}
                  <TableCell className="text-right whitespace-nowrap max-sm:hidden">
                    {listingPriceLabel(r)}
                  </TableCell>
                  <TableCell
                    className="pr-6 max-sm:hidden"
                    title={blockers.map((b) => `• ${b.message}`).join('\n') || undefined}
                  >
                    <div className="flex flex-col items-start gap-1 xl:flex-row xl:items-center">
                      {badges}
                    </div>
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

/** Grupo de abas de escopo (canal, status) com rótulo à esquerda. */
function ScopeTabs({
  label,
  value,
  onValueChange,
  children,
}: {
  label: string
  value: string
  onValueChange?: (value: string) => void
  children: ReactNode
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <Tabs value={value} onValueChange={onValueChange}>
        <TabsList aria-label={label}>{children}</TabsList>
      </Tabs>
    </div>
  )
}

/** Data e hora em que o anúncio foi publicado ("07/12/2026" e "19:42" abaixo). */
function PublishedAt({ value }: { value: string | null }) {
  if (!value) return <span className="text-muted-foreground">—</span>
  const date = new Date(value)
  return (
    <time dateTime={value} className="block leading-tight">
      {date.toLocaleDateString('pt-BR')}
      <span className="block text-xs text-muted-foreground">
        {date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
      </span>
    </time>
  )
}

/** Rascunhos e anúncios ainda no ML podem entrar em ações em lote. */
function canSelect(row: ListingRow): boolean {
  return row.status !== 'closed'
}

/** Frete do anúncio (Mercado Envios): grátis para o comprador ou pago por ele. */
function ShippingLabel({ free }: { free: boolean }) {
  return free ? (
    <Badge className="bg-success text-success-foreground">Grátis</Badge>
  ) : (
    <span className="text-sm whitespace-nowrap text-muted-foreground">Pago pelo comprador</span>
  )
}

/** Grade de atributos com os mesmos filtros da lista (categoria, situação e lote). */
function gridLink(params: URLSearchParams): string {
  const next = new URLSearchParams()
  for (const key of ['categoria', 'situacao', 'lote']) {
    const value = params.get(key)
    if (value) next.set(key, value)
  }
  const text = next.toString()
  return text ? `/anuncios/grade?${text}` : '/anuncios/grade'
}

function CategoryDialog({
  open,
  onOpenChange,
  count,
  title,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  count: number
  title: string
  onConfirm: (categoryId: string) => void
}) {
  const [choice, setChoice] = useState<{ id: string; path: string[] } | null>(null)

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setChoice(null)
        onOpenChange(o)
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Trocar categoria</DialogTitle>
          <DialogDescription>
            {count === 1
              ? 'O anúncio selecionado passa'
              : `Os ${count} anúncios selecionados passam`}{' '}
            para a categoria escolhida. Atributos que existem na nova categoria são mantidos; marca,
            modelo e variações são preenchidos de novo.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <CategoryPicker
            key={title}
            path={choice?.path ?? []}
            title={title}
            onSelect={(id, path) => setChoice({ id, path })}
          />
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={!choice} onClick={() => choice && onConfirm(choice.id)}>
            {count === 1 ? 'Aplicar ao anúncio' : `Aplicar aos ${count} anúncios`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
