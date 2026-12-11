import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ChevronRight,
  CircleAlert,
  Download,
  ExternalLink,
  Info,
  Layers,
  LoaderCircle,
  PackagePlus,
  RefreshCw,
  Search,
} from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCan } from '@/features/auth/permissions'
import { useMeliAccounts } from '@/features/integrations/use-integrations'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { ApiError } from '@/lib/api'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import {
  importedApi,
  importedKeys,
  type ImportedItem,
  type ImportedLinkState,
  type ImportedVariation,
} from './imported-items-api'
import { CreateProductsDialog } from './create-products-dialog'
import { GroupProductsDialog } from './group-products-dialog'
import {
  canCreateProduct,
  canGroup,
  importSummary,
  MAX_GROUP_ITEMS,
  MIN_GROUP_ITEMS,
  LINK_REASONS,
  LINK_TABS,
  MAX_CREATE_PRODUCTS,
  mlStatusLabel,
  stockDiffers,
  variationProducts,
  variationsSummary,
} from './imported-items'

const PAGE_SIZE = 20
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback

/** /anuncios/importados: anúncios que o vendedor já tinha no Mercado Livre. */
export function ImportedItemsPage() {
  const [params, setParams] = useSearchParams()
  const tabParam = params.get('situacao')
  const tab = LINK_TABS.find((t) => t.value === tabParam)?.value ?? 'all'
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const [search, setSearch] = useState(params.get('busca') ?? '')
  const debounced = useDebouncedValue(search.trim(), 300)
  const queryClient = useQueryClient()
  const accounts = useMeliAccounts()
  const account = accounts.data?.find((a) => a.status === 'active')
  const canSync = useCan('listings.publish')
  const canCreate = useCan('products.import')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirm, setConfirm] = useState<ImportedItem[] | null>(null)
  const [creating, setCreating] = useState<ImportedItem[] | null>(null)
  const [grouping, setGrouping] = useState<ImportedItem[] | null>(null)

  const q = {
    state: tab === 'all' ? undefined : (tab as ImportedLinkState),
    search: debounced || undefined,
    page,
    pageSize: PAGE_SIZE,
  }
  const query = useQuery({
    queryKey: importedKeys.list(q),
    queryFn: ({ signal }) => importedApi.list(q, signal),
    placeholderData: keepPreviousData,
    // Enquanto importa, acompanha o andamento.
    refetchInterval: (qr) =>
      qr.state.data?.imports.some((i) => i.status === 'running') ? 2000 : false,
  })
  const data = query.data
  const running = data?.imports.find((i) => i.mlUserId === account?.mlUserId)

  useEffect(() => {
    if (debounced !== (params.get('busca') ?? '')) update({ busca: debounced || null })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando a busca muda
  }, [debounced])

  function update(next: Record<string, string | null>) {
    setSelected(new Set())
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(next)) {
          if (v) p.set(k, v)
          else p.delete(k)
        }
        if (!('pagina' in next)) p.delete('pagina')
        return p
      },
      { replace: true },
    )
  }

  const invalidate = () => queryClient.invalidateQueries({ queryKey: importedKeys.all })

  const start = useMutation({
    mutationFn: () => importedApi.start(account?.mlUserId ?? ''),
    onSuccess: () => {
      toast.success('Importação iniciada')
      void invalidate()
    },
    onError: (err) => toast.error(errorMessage(err, 'Não foi possível iniciar a importação')),
  })
  const relink = useMutation({
    mutationFn: importedApi.relink,
    onSuccess: ({ changed }) => {
      toast.success(
        changed === 0
          ? 'Vínculos conferidos: nada mudou'
          : `${changed} ${changed === 1 ? 'anúncio mudou' : 'anúncios mudaram'} de situação`,
      )
      void invalidate()
    },
    onError: (err) => toast.error(errorMessage(err, 'Não foi possível conferir os vínculos')),
  })
  const toggle = useMutation({
    mutationFn: ({ ids, enabled }: { ids: string[]; enabled: boolean }) =>
      importedApi.stockSync(ids, enabled),
    onSuccess: (result, { enabled }) => {
      setSelected(new Set())
      setConfirm(null)
      if (!enabled) toast.success('Sincronização de estoque desligada')
      else if (result.sync && result.sync.failed > 0)
        toast.warning(
          `Sincronização ligada, mas o ML recusou ${result.sync.failed} ${result.sync.failed === 1 ? 'item' : 'itens'}. Veja o motivo na lista.`,
        )
      else
        toast.success('Sincronização de estoque ligada: o ML já mostra a quantidade da plataforma')
      void invalidate()
    },
    onError: (err) =>
      toast.error(errorMessage(err, 'Não foi possível alterar a sincronização de estoque')),
  })

  const rows = data?.items ?? []
  const selectableRow = (r: ImportedItem) =>
    (canSync && r.stockSyncable) || (canCreate && canCreateProduct(r))
  const selectable = rows.filter(selectableRow)
  const selectedRows = rows.filter((r) => selected.has(r.id))
  const selectedSyncable = canSync ? selectedRows.filter((r) => r.stockSyncable) : []
  const selectedCreatable = canCreate ? selectedRows.filter(canCreateProduct) : []
  const selectedGroupable = canCreate ? selectedRows.filter(canGroup) : []
  const allSelected = selectable.length > 0 && selectable.every((r) => selected.has(r.id))
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const nothingImported = data && data.counts.all === 0 && !debounced

  function setRow(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function askCreate(items: ImportedItem[]) {
    if (items.length > MAX_CREATE_PRODUCTS) {
      toast.error(`Escolha até ${MAX_CREATE_PRODUCTS} anúncios por vez`)
      return
    }
    setCreating(items)
  }

  function askEnable(items: ImportedItem[]) {
    const eligible = items.filter((i) => i.stockSyncable && !i.stockSync)
    if (eligible.length === 0) {
      toast.info('Os anúncios escolhidos já recebem o estoque da plataforma')
      return
    }
    setConfirm(eligible)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <Link
            to="/anuncios"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Anúncios
          </Link>
        }
        title="Anúncios importados do Mercado Livre"
        description="Os anúncios que você criou direto no Mercado Livre, ligados aos produtos do catálogo pelo SKU."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => relink.mutate()}
              disabled={relink.isPending || !data || data.counts.all === 0}
            >
              <RefreshCw className={cn(relink.isPending && 'animate-spin')} />
              Conferir vínculos
            </Button>
            <Button
              onClick={() => start.mutate()}
              disabled={!account || start.isPending || running?.status === 'running'}
            >
              {start.isPending || running?.status === 'running' ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <Download />
              )}
              Importar anúncios
            </Button>
          </>
        }
      />

      {accounts.data && !account && (
        <Alert>
          <Info />
          <AlertDescription>
            Conecte uma conta do Mercado Livre em{' '}
            <Link to="/integracoes" className="underline underline-offset-4">
              Integrações
            </Link>{' '}
            para importar os anúncios.
          </AlertDescription>
        </Alert>
      )}

      {running && (
        <Alert variant={running.status === 'failed' ? 'destructive' : 'default'}>
          {running.status === 'running' ? (
            <LoaderCircle className="animate-spin" />
          ) : running.status === 'failed' ? (
            <CircleAlert />
          ) : (
            <Info />
          )}
          <AlertDescription>
            {importSummary(running)}
            {running.status === 'done' && running.finishedAt && (
              <span className="text-muted-foreground">
                {' '}
                · em {dateTime.format(new Date(running.finishedAt))}
              </span>
            )}
          </AlertDescription>
        </Alert>
      )}

      {nothingImported ? (
        <EmptyState icon={Download} title="Nenhum anúncio importado ainda">
          Traga os anúncios que você já tem no Mercado Livre. Nada muda neles: a plataforma só passa
          a enviar o estoque quando você ligar, anúncio por anúncio.
        </EmptyState>
      ) : (
        <>
          <Alert>
            <Info />
            <AlertDescription>
              A importação não altera nada no Mercado Livre. Ligue a sincronização de estoque nos
              anúncios vinculados depois de conferir a quantidade: a partir daí o ML mostra o
              disponível da plataforma.
            </AlertDescription>
          </Alert>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Tabs value={tab} onValueChange={(v) => update({ situacao: v === 'all' ? null : v })}>
              <TabsList className="flex-wrap justify-start group-data-horizontal/tabs:h-auto">
                {LINK_TABS.map((t) => (
                  <TabsTrigger key={t.value} value={t.value}>
                    {t.label}
                    {data && ` (${data.counts[t.value]})`}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <InputGroup className="lg:max-w-xs">
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                placeholder="Título, SKU, MLB ou produto"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Buscar anúncios importados"
              />
            </InputGroup>
          </div>

          {selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-4 py-2 text-sm">
              <span className="font-medium">
                {selected.size} {selected.size === 1 ? 'selecionado' : 'selecionados'}
              </span>
              {selectedCreatable.length > 0 && (
                <Button size="sm" onClick={() => askCreate(selectedCreatable)}>
                  <PackagePlus />
                  {selectedCreatable.length === 1
                    ? 'Criar produto'
                    : `Criar ${selectedCreatable.length} produtos`}
                </Button>
              )}
              {selectedGroupable.length >= MIN_GROUP_ITEMS && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (selectedGroupable.length > MAX_GROUP_ITEMS) {
                      toast.error(`Escolha até ${MAX_GROUP_ITEMS} anúncios por produto`)
                      return
                    }
                    setGrouping(selectedGroupable)
                  }}
                >
                  <Layers />
                  Juntar num produto com variações
                </Button>
              )}
              {selectedSyncable.length > 0 && (
                <>
                  <Button
                    size="sm"
                    variant={selectedCreatable.length > 0 ? 'outline' : 'default'}
                    onClick={() => askEnable(selectedSyncable)}
                    disabled={toggle.isPending}
                  >
                    Ligar sincronização de estoque
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      toggle.mutate({ ids: selectedSyncable.map((r) => r.id), enabled: false })
                    }
                    disabled={toggle.isPending}
                  >
                    Desligar
                  </Button>
                </>
              )}
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                Limpar seleção
              </Button>
            </div>
          )}

          {!data ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <>
              <Card className={cn('transition-opacity', query.isPlaceholderData && 'opacity-60')}>
                <CardContent className="px-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10 pl-6">
                          {(canSync || canCreate) && (
                            <Checkbox
                              checked={allSelected}
                              disabled={selectable.length === 0}
                              onCheckedChange={(c) =>
                                setSelected(c ? new Set(selectable.map((r) => r.id)) : new Set())
                              }
                              aria-label="Selecionar todos"
                            />
                          )}
                        </TableHead>
                        <TableHead>Anúncio</TableHead>
                        <TableHead className="hidden lg:table-cell">Produto no catálogo</TableHead>
                        <TableHead className="hidden text-right md:table-cell">Preço</TableHead>
                        <TableHead className="text-center">Quantidade ML</TableHead>
                        <TableHead className="text-center">Quantidade estoque</TableHead>
                        <TableHead className="pr-6 pl-6">Sincronização de estoque</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7}>
                            <EmptyFilterResult
                              message="Nenhum anúncio encontrado com esses filtros."
                              onClear={() => {
                                setSearch('')
                                update({ situacao: null, busca: null })
                              }}
                            />
                          </TableCell>
                        </TableRow>
                      ) : (
                        rows.map((item) => (
                          <ItemRow
                            key={item.id}
                            item={item}
                            canSync={canSync}
                            selectable={selectableRow(item)}
                            onCreate={
                              canCreate && canCreateProduct(item) ? () => askCreate([item]) : null
                            }
                            checked={selected.has(item.id)}
                            onCheck={(c) => setRow(item.id, c)}
                            busy={toggle.isPending}
                            onToggle={(enabled) =>
                              enabled
                                ? askEnable([item])
                                : toggle.mutate({ ids: [item.id], enabled: false })
                            }
                          />
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
              <ListFooter
                summary={
                  <>
                    {data.total} {data.total === 1 ? 'anúncio' : 'anúncios'}
                  </>
                }
                page={page}
                totalPages={totalPages}
                onPageChange={(p) => update({ pagina: String(p) })}
              />
            </>
          )}
        </>
      )}

      <AlertDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ligar a sincronização de estoque?</AlertDialogTitle>
            <AlertDialogDescription>
              O Mercado Livre passa a mostrar o disponível da plataforma
              {confirm && confirm.length === 1
                ? ' neste anúncio'
                : ` em ${confirm?.length} anúncios`}
              , agora e a cada mudança no estoque.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {confirm && (
            <ul className="max-h-56 space-y-1 overflow-y-auto text-sm">
              {confirm.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3">
                  <span className="truncate">{i.title}</span>
                  <span
                    className={cn(
                      'shrink-0 tabular-nums',
                      stockDiffers(i) && 'font-medium text-warning-foreground',
                    )}
                  >
                    {i.mlQuantity ?? '—'} → {i.available ?? 0}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={toggle.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={toggle.isPending}
              onClick={(e) => {
                e.preventDefault()
                if (confirm) toggle.mutate({ ids: confirm.map((i) => i.id), enabled: true })
              }}
            >
              {toggle.isPending && <LoaderCircle className="animate-spin" />}
              Ligar sincronização
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <GroupProductsDialog
        items={grouping}
        onClose={() => {
          setGrouping(null)
          setSelected(new Set())
        }}
      />

      <CreateProductsDialog
        items={creating}
        onClose={() => {
          setCreating(null)
          setSelected(new Set())
        }}
      />
    </div>
  )
}

function ItemRow({
  item,
  canSync,
  selectable,
  onCreate,
  checked,
  onCheck,
  busy,
  onToggle,
}: {
  item: ImportedItem
  canSync: boolean
  selectable: boolean
  /** Abre a criação do produto (null quando não dá ou falta permissão). */
  onCreate: (() => void) | null
  checked: boolean
  onCheck: (checked: boolean) => void
  busy: boolean
  onToggle: (enabled: boolean) => void
}) {
  const [open, setOpen] = useState(false)
  const hasVariations = item.variations.length > 0
  return (
    <Fragment>
      <TableRow>
        <TableCell className="pl-6">
          {selectable && (
            <Checkbox
              checked={checked}
              onCheckedChange={(c) => onCheck(c === true)}
              aria-label={`Selecionar ${item.title}`}
            />
          )}
        </TableCell>
        <TableCell>
          <div className="flex items-center gap-3">
            <ProductThumbnail url={item.thumbnail} alt="" />
            <div className="min-w-0">
              <p className="max-w-56 truncate font-medium">{item.title}</p>
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                {item.permalink ? (
                  <a
                    href={item.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono hover:underline"
                  >
                    {item.mlItemId}
                    <ExternalLink className="size-3" />
                  </a>
                ) : (
                  <span className="font-mono">{item.mlItemId}</span>
                )}
                <span>{mlStatusLabel(item.status)}</span>
                {item.sku && <span className="font-mono">SKU {item.sku}</span>}
                {item.fulfillment && <Badge variant="outline">Full</Badge>}
              </p>
              {hasVariations && (
                <button
                  type="button"
                  onClick={() => setOpen(!open)}
                  aria-expanded={open}
                  className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <ChevronRight
                    className={cn('size-3 transition-transform', open && 'rotate-90')}
                  />
                  {item.variations.length} {item.variations.length === 1 ? 'variação' : 'variações'}
                </button>
              )}
            </div>
          </div>
        </TableCell>
        <TableCell className="hidden lg:table-cell">
          {hasVariations ? (
            <VariationsProduct item={item} onCreate={onCreate} />
          ) : item.link ? (
            <Link to={`/produtos/${item.link.productId}`} className="hover:underline">
              <span className="block max-w-56 truncate">{item.link.productName}</span>
              {item.link.label && (
                <span className="block text-xs text-muted-foreground">{item.link.label}</span>
              )}
            </Link>
          ) : (
            <div className="max-w-56 space-y-1">
              <span className="block text-xs text-warning-foreground">
                {LINK_REASONS[item.linkState as Exclude<ImportedLinkState, 'linked'>]}
              </span>
              {onCreate && (
                <Button size="xs" variant="outline" onClick={onCreate}>
                  <PackagePlus />
                  Criar produto
                </Button>
              )}
            </div>
          )}
        </TableCell>
        <TableCell className="hidden text-right tabular-nums md:table-cell">
          {item.price === null ? '—' : formatMoney(item.price)}
        </TableCell>
        <TableCell className="text-center tabular-nums">{item.mlQuantity ?? '—'}</TableCell>
        <TableCell
          className={cn(
            'text-center tabular-nums',
            stockDiffers(item) && !item.stockSync && 'font-medium text-warning-foreground',
          )}
        >
          {item.available ?? '—'}
        </TableCell>
        <TableCell className="pr-6 pl-6">
          {item.stockSyncable || item.stockSync ? (
            <div className="flex items-center gap-2">
              <Switch
                checked={item.stockSync}
                disabled={!canSync || busy}
                onCheckedChange={onToggle}
                aria-label={`Sincronização de estoque de ${item.title}`}
              />
              <span className="text-xs text-muted-foreground">
                {item.stockError ? (
                  <span className="text-destructive" title={item.stockError}>
                    ML recusou
                  </span>
                ) : item.stockSync ? (
                  item.stockSyncedAt ? (
                    `Enviado ${dateTime.format(new Date(item.stockSyncedAt))}`
                  ) : (
                    'Ligado'
                  )
                ) : (
                  'Desligado'
                )}
              </span>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">
              {item.fulfillment ? 'Estoque no Full' : '—'}
            </span>
          )}
        </TableCell>
      </TableRow>
      {open && item.variations.map((v) => <VariationRow key={v.mlVariationId} variation={v} />)}
    </Fragment>
  )
}

/** Coluna "Produto no catálogo" de um anúncio com variações. */
function VariationsProduct({
  item,
  onCreate,
}: {
  item: ImportedItem
  onCreate: (() => void) | null
}) {
  const products = variationProducts(item)
  const allLinked = item.linkState === 'linked'
  return (
    <div className="max-w-56 space-y-0.5">
      {products.slice(0, 1).map((p) => (
        <Link
          key={p.productId}
          to={`/produtos/${p.productId}`}
          className="block truncate hover:underline"
        >
          {p.productName}
          {products.length > 1 && (
            <span className="text-muted-foreground"> +{products.length - 1}</span>
          )}
        </Link>
      ))}
      <span
        className={cn(
          'block text-xs',
          allLinked ? 'text-muted-foreground' : 'text-warning-foreground',
        )}
      >
        {variationsSummary(item)}
      </span>
      {!allLinked && (
        <span className="block text-xs text-muted-foreground">{LINK_REASONS.variations}</span>
      )}
      {onCreate && (
        <Button size="xs" variant="outline" onClick={onCreate}>
          <PackagePlus />
          Criar produto
        </Button>
      )}
    </div>
  )
}

/** Linha de uma variação, aberta abaixo do anúncio. */
function VariationRow({ variation: v }: { variation: ImportedVariation }) {
  const differs = stockDiffers(v)
  return (
    <TableRow className="bg-muted/30 hover:bg-muted/30">
      <TableCell className="pl-6" />
      <TableCell>
        <div className="pl-14">
          <p className="max-w-56 truncate text-sm">{v.label || `Variação ${v.mlVariationId}`}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {v.sku ? `SKU ${v.sku}` : 'Sem SKU'}
          </p>
        </div>
      </TableCell>
      <TableCell className="hidden lg:table-cell">
        {v.link ? (
          <Link to={`/produtos/${v.link.productId}`} className="hover:underline">
            <span className="block max-w-56 truncate">{v.link.productName}</span>
            {v.link.label && (
              <span className="block text-xs text-muted-foreground">{v.link.label}</span>
            )}
          </Link>
        ) : (
          <span className="block max-w-56 text-xs text-warning-foreground">
            {v.sku ? LINK_REASONS.sku_not_found : LINK_REASONS.no_sku}
          </span>
        )}
      </TableCell>
      <TableCell className="hidden md:table-cell" />
      <TableCell className="text-center tabular-nums">{v.mlQuantity ?? '—'}</TableCell>
      <TableCell
        className={cn('text-center tabular-nums', differs && 'font-medium text-warning-foreground')}
      >
        {v.available ?? '—'}
      </TableCell>
      <TableCell className="pr-6 pl-6 text-xs">
        {v.stockError && (
          <span className="text-destructive" title={v.stockError}>
            ML recusou
          </span>
        )}
      </TableCell>
    </TableRow>
  )
}
