import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Check,
  Columns3,
  ImagePlus,
  Info,
  LoaderCircle,
  PaintBucket,
  Save,
  TriangleAlert,
  Undo2,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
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
import { catalogApi } from '@/features/catalog/catalog-api'
import { catalogKeys } from '@/features/catalog/use-catalog'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  cellValue,
  countEdits,
  EMPTY_VALUE,
  fieldValue,
  fillColumn,
  fillPackage,
  gridColumns,
  isEmpty,
  isMapped,
  needs,
  otherBlockers,
  parsePackage,
  pendingColumns,
  setCell,
  setField,
  setVariantPrices,
  suggestionsId,
  toGridItems,
  variantPriceValue,
  type GridEdits,
  type PackageDraft,
  type PackageEdits,
} from './attribute-grid'
import { AttributeGridCell } from './attribute-grid-cell'
import { FillPackage, PackageCell } from './package-cell'
import { ProductPhotosSheet } from './product-photos-sheet'
import { VariationPricesCell } from './variation-prices-cell'
import {
  listingKeys,
  listingsApi,
  MAX_GRID_ITEMS,
  type BulkEditResult,
  type CategoryAttribute,
  type ListingAttributeValue,
  type ListingRow,
  type ListingSituation,
  type ListingsQuery,
} from './listings-api'
import { ReadinessBadge } from './readiness-badge'

const PAGE_SIZE = 50
/** Máximo de embalagens por chamada ao catálogo. */
const MAX_BULK_PACKAGES = 500

const EXTRA_LABELS = {
  title: 'Nome da família',
  price: 'Preço',
  package: 'Embalagem',
  photos: 'Fotos',
} as const

const SITUATION_PARAM: Record<string, ListingSituation> = {
  prontos: 'ready',
  pendentes: 'pending',
}

/**
 * Grade de atributos: completa os campos obrigatórios de vários rascunhos da
 * mesma categoria de uma vez, como numa planilha. As alterações ficam na tela
 * (inclusive ao trocar de página) até o vendedor salvar.
 */
export function AttributeGridPage() {
  const [params, setParams] = useSearchParams()
  const queryClient = useQueryClient()
  const categoryId = params.get('categoria') ?? undefined
  const bulkJobId = params.get('lote') ?? undefined
  const situationParam = params.get('situacao') ?? 'todos'
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const [edits, setEdits] = useState<GridEdits>({})
  // Colunas opcionais escolhidas valem só para a categoria em que foram escolhidas.
  const [extra, setExtra] = useState<{ categoryId?: string; ids: string[] }>({ ids: [] })
  const extraColumns = extra.categoryId === categoryId ? extra.ids : []
  const setExtraColumns = (update: (ids: string[]) => string[]) =>
    setExtra({ categoryId, ids: update(extraColumns) })
  /** Embalagens digitadas, por produto. */
  const [packages, setPackages] = useState<PackageEdits>({})
  /** Erros por rascunho e por produto (embalagem). */
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [productErrors, setProductErrors] = useState<Record<string, string>>({})
  const [photosFor, setPhotosFor] = useState<{ id: string; name: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const dirty = countEdits(edits, packages)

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

  const listQuery: ListingsQuery = {
    categoryId,
    bulkJobId,
    situation: SITUATION_PARAM[situationParam],
    page,
    pageSize: PAGE_SIZE,
  }
  const list = useQuery({
    queryKey: listingKeys.list(listQuery),
    queryFn: ({ signal }) => listingsApi.list(listQuery, signal),
    placeholderData: keepPreviousData,
  })
  const category = useQuery({
    queryKey: listingKeys.category(categoryId ?? ''),
    queryFn: ({ signal }) => listingsApi.getCategory(categoryId ?? '', signal),
    enabled: !!categoryId,
    staleTime: 10 * 60_000,
  })
  const data = list.data
  const categories = data?.categories ?? []

  // Sem categoria escolhida: abre na que tem mais rascunhos.
  useEffect(() => {
    if (!categoryId && categories.length > 0) updateParams({ categoria: categories[0].id })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando chegam as categorias
  }, [categoryId, categories.length])

  // Avisa antes de fechar a aba com alterações não salvas.
  useEffect(() => {
    if (dirty.total === 0) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty.total])

  const columns = category.data ? gridColumns(category.data, extraColumns) : []
  const optionalColumns =
    category.data?.attributes.filter((a) => !a.required && !extraColumns.includes(a.id)) ?? []
  const rows = data?.items ?? []
  const extras = pendingColumns(rows)
  const maxTitle = category.data?.maxTitleLength ?? 60
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  function editCell(row: ListingRow, value: ListingAttributeValue) {
    setEdits((prev) => setCell(prev, row, value))
  }

  function fill(attribute: CategoryAttribute, value: ListingAttributeValue, mode: 'empty' | 'all') {
    const result = fillColumn(edits, rows, attribute.id, value, mode)
    setEdits(result.edits)
    toast.info(
      result.changed === 0
        ? 'Nenhuma célula para preencher nesta página'
        : `${attribute.name}: ${result.changed === 1 ? '1 célula preenchida' : `${result.changed} células preenchidas`}. Salve para gravar.`,
    )
  }

  function setPackage(productId: string, draft: PackageDraft) {
    setPackages((prev) => ({ ...prev, [productId]: draft }))
    setProductErrors((prev) => without(prev, productId))
  }

  function fillPackageColumn(draft: PackageDraft, mode: 'empty' | 'all') {
    const result = fillPackage(packages, rows, draft, mode)
    setPackages(result.packages)
    toast.info(
      result.changed === 0
        ? 'Nenhum produto sem embalagem nesta página'
        : `Embalagem: ${plural(result.changed, 'produto preenchido', 'produtos preenchidos')}. Salve para gravar.`,
    )
  }

  function discardRow(row: ListingRow) {
    setEdits((prev) => without(prev, row.id))
    setPackages((prev) => without(prev, row.productId))
    setErrors((prev) => without(prev, row.id))
    setProductErrors((prev) => without(prev, row.productId))
  }

  /**
   * Salva primeiro as embalagens (no produto) e depois os rascunhos: assim a
   * situação calculada ao salvar o rascunho já considera a embalagem nova.
   */
  async function save() {
    const { items, errors: listingProblems } = toGridItems(edits)
    const packageItems: Array<{
      id: string
      package: Exclude<ReturnType<typeof parsePackage>, string>
    }> = []
    const packageProblems: Record<string, string> = {}
    for (const [productId, draft] of Object.entries(packages)) {
      const parsed = parsePackage(draft)
      if (typeof parsed === 'string') packageProblems[productId] = parsed
      else packageItems.push({ id: productId, package: parsed })
    }
    if (Object.keys(listingProblems).length + Object.keys(packageProblems).length > 0) {
      setErrors(listingProblems)
      setProductErrors(packageProblems)
      toast.error('Corrija os valores destacados antes de salvar.')
      return
    }

    setSaving(true)
    const result: BulkEditResult = { updated: [], failed: [] }
    const failedPackages: Record<string, string> = {}
    let savedPackages = 0
    try {
      for (let i = 0; i < packageItems.length; i += MAX_BULK_PACKAGES) {
        const part = await catalogApi.bulkPackage(packageItems.slice(i, i + MAX_BULK_PACKAGES))
        savedPackages += part.updated
        for (const f of part.failed) failedPackages[f.id] = f.message
      }
      for (let i = 0; i < items.length; i += MAX_GRID_ITEMS) {
        const part = await listingsApi.bulkEdit(items.slice(i, i + MAX_GRID_ITEMS))
        result.updated.push(...part.updated)
        result.failed.push(...part.failed)
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível salvar.')
    } finally {
      // Salvos saem das alterações; os com erro ficam, com a mensagem na linha.
      const saved = new Set(result.updated.map((u) => u.id))
      const savedProducts = new Set(
        packageItems.map((p) => p.id).filter((id) => !(id in failedPackages)),
      )
      setEdits((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !saved.has(id))))
      setPackages((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([id]) => !savedProducts.has(id))),
      )
      setErrors(Object.fromEntries(result.failed.map((f) => [f.id, f.message])))
      setProductErrors(failedPackages)
      for (const id of saved)
        void queryClient.invalidateQueries({ queryKey: listingKeys.detail(id) })
      if (savedProducts.size > 0) void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
      await queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
      setSaving(false)
    }

    const failures = result.failed.length + Object.keys(failedPackages).length
    const parts = [
      result.updated.length > 0 &&
        plural(result.updated.length, 'rascunho salvo', 'rascunhos salvos'),
      savedPackages > 0 && plural(savedPackages, 'embalagem gravada', 'embalagens gravadas'),
    ].filter(Boolean)
    if (parts.length === 0 && failures === 0) return
    const message = parts.join(', ') || 'Nada foi salvo'
    if (failures === 0) toast.success(message)
    else
      toast.warning(`${message}. ${plural(failures, 'com erro', 'com erro')}`, {
        description: 'Veja a mensagem nas linhas destacadas.',
      })
  }

  /** Fecha o painel de fotos; se entrou foto, a situação dos rascunhos muda. */
  function closePhotos(changed: boolean) {
    setPhotosFor(null)
    if (changed) {
      void queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
    }
  }

  return (
    <div className="space-y-6 pb-20">
      <PageHeader
        eyebrow={
          <Link
            to={`/anuncios${bulkJobId ? `?lote=${bulkJobId}` : ''}`}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Anúncios
          </Link>
        }
        title="Completar rascunhos em grade"
        description="Complete as pendências de vários rascunhos da mesma categoria de uma vez: atributos e, quando faltarem, nome da família, preço, embalagem e fotos. Use o balde no título da coluna para repetir um valor."
      />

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
        <Select
          value={categoryId ?? ''}
          onValueChange={(v) => updateParams({ categoria: v })}
          disabled={dirty.total > 0}
        >
          <SelectTrigger className="lg:w-80" aria-label="Categoria">
            <SelectValue placeholder="Escolha a categoria" />
          </SelectTrigger>
          <SelectContent>
            {categoryId && !categories.some((c) => c.id === categoryId) && (
              <SelectItem value={categoryId}>{category.data?.name ?? categoryId}</SelectItem>
            )}
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name} ({c.count})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {dirty.total > 0 && (
          <span className="text-sm text-muted-foreground">
            Salve ou descarte as alterações para trocar de categoria.
          </span>
        )}
        <Tabs
          className="lg:ml-auto"
          value={situationParam}
          onValueChange={(v) => updateParams({ situacao: v === 'todos' ? null : v })}
        >
          <TabsList>
            <TabsTrigger value="todos">Todos{data && ` (${data.counts.all})`}</TabsTrigger>
            <TabsTrigger value="pendentes">
              Com pendências{data && ` (${data.counts.pending})`}
            </TabsTrigger>
            <TabsTrigger value="prontos">Prontos{data && ` (${data.counts.ready})`}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {category.data?.requiresSizeGrid && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertDescription>
            Esta categoria exige tabela de medidas (moda), que ainda não é suportada: os rascunhos
            dela continuam pendentes mesmo com os atributos preenchidos.
          </AlertDescription>
        </Alert>
      )}

      {list.isError || category.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {(list.error ?? category.error) instanceof ApiError
              ? (list.error ?? category.error)?.message
              : 'Não foi possível carregar a grade.'}
          </AlertDescription>
        </Alert>
      ) : !data || (categoryId && !category.data) ? (
        <Card>
          <CardContent className="space-y-3">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </CardContent>
        </Card>
      ) : !categoryId || rows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {categoryId
              ? 'Nenhum rascunho desta categoria com esses filtros.'
              : 'Nenhum rascunho com categoria ainda. Escolha a categoria dos rascunhos na lista de Anúncios.'}
          </CardContent>
        </Card>
      ) : (
        <>
          {columns.length === 0 && (
            <Alert variant="info">
              <Info />
              <AlertDescription>
                Esta categoria não tem atributos obrigatórios. Use "Coluna" para preencher os
                opcionais.
              </AlertDescription>
            </Alert>
          )}
          <Card className={list.isPlaceholderData ? 'opacity-60 transition-opacity' : ''}>
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky left-0 z-10 min-w-64 bg-card pl-6">
                      Rascunho
                    </TableHead>
                    {columns.map((attribute) => (
                      <TableHead key={attribute.id} className="min-w-44 align-middle">
                        <div className="flex items-center gap-1">
                          <span className="truncate" title={attribute.hint ?? attribute.name}>
                            {attribute.name}
                            {attribute.required && <span className="text-destructive">*</span>}
                          </span>
                          <FillColumn attribute={attribute} onApply={fill} />
                          {!attribute.required && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() =>
                                setExtraColumns((prev) => prev.filter((id) => id !== attribute.id))
                              }
                              aria-label={`Esconder a coluna ${attribute.name}`}
                            >
                              <X />
                            </Button>
                          )}
                        </div>
                      </TableHead>
                    ))}
                    {extras.map((column) => (
                      <TableHead
                        key={column}
                        className={cn('align-middle', column === 'title' ? 'min-w-64' : 'min-w-36')}
                      >
                        <div className="flex items-center gap-1">
                          {EXTRA_LABELS[column]}
                          <span className="text-destructive">*</span>
                          {column === 'package' && <FillPackage onApply={fillPackageColumn} />}
                        </div>
                      </TableHead>
                    ))}
                    <TableHead className="pr-6">
                      <div className="flex items-center justify-between gap-2">
                        Situação
                        <AddColumn
                          options={optionalColumns}
                          onAdd={(id) => setExtraColumns((prev) => [...prev, id])}
                        />
                      </div>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => {
                    const edited = !!edits[row.id] || !!packages[row.productId]
                    const error = errors[row.id] ?? productErrors[row.productId]
                    const others = otherBlockers(row)
                    return (
                      <TableRow
                        key={row.id}
                        className={cn('align-top', error && 'bg-destructive/5')}
                      >
                        <TableCell className="sticky left-0 z-10 max-w-72 bg-card pl-6">
                          <div className="flex items-start gap-3">
                            <ProductThumbnail url={row.imageUrl} alt={row.title} />
                            <div className="min-w-0">
                              <Link
                                to={`/anuncios/${row.id}`}
                                className="block truncate font-medium hover:underline"
                                title={row.title}
                              >
                                {row.title}
                              </Link>
                              {row.sku && (
                                <p className="truncate font-mono text-xs text-muted-foreground">
                                  {row.sku}
                                </p>
                              )}
                              {error && (
                                <p className="text-xs whitespace-normal text-destructive">
                                  {error}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        {columns.map((attribute) => {
                          if (isMapped(row, attribute.id)) {
                            return (
                              <TableCell
                                key={attribute.id}
                                className="text-xs text-muted-foreground"
                              >
                                Vem das variações
                              </TableCell>
                            )
                          }
                          const value = cellValue(row, edits, attribute.id)
                          return (
                            <TableCell key={attribute.id}>
                              <AttributeGridCell
                                attribute={attribute}
                                value={value}
                                onChange={(v) => editCell(row, v)}
                                missing={attribute.required && isEmpty(value)}
                                edited={!!edits[row.id]?.values[attribute.id]}
                                label={`${attribute.name} de ${row.title}`}
                              />
                            </TableCell>
                          )
                        })}
                        {extras.map((column) => (
                          <TableCell key={column}>
                            {column === 'price' && row.variants.length > 0 ? (
                              <VariationPricesCell
                                variants={row.variants}
                                value={Object.fromEntries(
                                  row.variants.map((v) => [
                                    v.id,
                                    variantPriceValue(row, edits, v.id),
                                  ]),
                                )}
                                onChange={(prices) =>
                                  setEdits((prev) => setVariantPrices(prev, row, prices))
                                }
                                edited={!!edits[row.id]?.variantPrices}
                                missing={needs(row, 'price')}
                                label={`Preços de ${row.title}`}
                              />
                            ) : column === 'title' || column === 'price' ? (
                              <FieldCell
                                row={row}
                                field={column}
                                value={fieldValue(row, edits, column)}
                                edited={edits[row.id]?.[column] !== undefined}
                                maxTitle={maxTitle}
                                onChange={(v) => setEdits((prev) => setField(prev, row, column, v))}
                              />
                            ) : column === 'package' ? (
                              <PackageCell
                                key={`${row.productId}-${packages[row.productId] ? 'e' : 's'}`}
                                draft={packages[row.productId]}
                                missing={needs(row, 'package')}
                                label={`Embalagem de ${row.title}`}
                                onChange={(d) => setPackage(row.productId, d)}
                              />
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                className={cn(
                                  'min-w-36 justify-start font-normal',
                                  needs(row, 'photos')
                                    ? 'border-destructive/50 bg-destructive/5 text-muted-foreground'
                                    : 'text-muted-foreground',
                                )}
                                onClick={() =>
                                  setPhotosFor({
                                    id: row.productId,
                                    name: row.productName ?? row.title,
                                  })
                                }
                                aria-label={`Fotos de ${row.title}`}
                              >
                                {needs(row, 'photos') ? (
                                  <>
                                    <ImagePlus />
                                    Adicionar fotos
                                  </>
                                ) : (
                                  <>
                                    <Check className="text-success" />
                                    Cadastradas
                                  </>
                                )}
                              </Button>
                            )}
                          </TableCell>
                        ))}
                        <TableCell className="pr-6">
                          <div className="flex items-center gap-2">
                            <span
                              title={
                                row.readiness?.blockers.map((b) => `• ${b.message}`).join('\n') ||
                                undefined
                              }
                            >
                              <ReadinessBadge
                                ready={row.readiness?.ready ?? row.ready}
                                count={row.readiness?.blockers.length ?? row.blockerCount}
                              />
                            </span>
                            {edited && (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => discardRow(row)}
                                aria-label={`Desfazer alterações de ${row.title}`}
                                title="Desfazer as alterações desta linha"
                              >
                                <Undo2 />
                              </Button>
                            )}
                          </div>
                          {others.length > 0 && (
                            <Link
                              to={`/anuncios/${row.id}`}
                              className="mt-1 block text-xs text-muted-foreground hover:underline"
                              title={others.map((m) => `• ${m}`).join('\n')}
                            >
                              {others.length === 1
                                ? '+1 pendência fora da grade'
                                : `+${others.length} pendências fora da grade`}
                            </Link>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          {/* Sugestões de texto do ML: uma lista por coluna, usada por todas as células. */}
          {columns
            .filter((a) => a.values.length > 0)
            .map((a) => (
              <datalist key={a.id} id={suggestionsId(a)}>
                {a.values.slice(0, 300).map((option) => (
                  <option key={option.id} value={option.name} />
                ))}
              </datalist>
            ))}
          <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
            <span>{plural(data.total, 'rascunho', 'rascunhos')}</span>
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

      {dirty.total > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center justify-end gap-3 px-6 py-3">
            <span className="mr-auto text-sm">
              {plural(dirty.total, 'alteração ainda não salva', 'alterações ainda não salvas')}
            </span>
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => {
                setEdits({})
                setPackages({})
                setErrors({})
                setProductErrors({})
              }}
            >
              Descartar
            </Button>
            <Button disabled={saving} onClick={() => void save()}>
              {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
              Salvar alterações
            </Button>
          </div>
        </div>
      )}

      <ProductPhotosSheet product={photosFor} onClose={closePhotos} />
    </div>
  )
}

/** Título ou preço do rascunho, editável na grade. */
function FieldCell({
  row,
  field,
  value,
  edited,
  maxTitle,
  onChange,
}: {
  row: ListingRow
  field: 'title' | 'price'
  value: string
  edited: boolean
  maxTitle: number
  onChange: (value: string) => void
}) {
  const tooLong = field === 'title' && value.length > maxTitle
  const missing = !edited && needs(row, field)
  return (
    <div className="space-y-1">
      <Input
        value={value}
        inputMode={field === 'price' ? 'decimal' : undefined}
        placeholder={field === 'price' ? '0,00' : 'Nome genérico do produto'}
        aria-label={`${field === 'title' ? 'Nome da família' : 'Preço'} de ${row.title}`}
        aria-invalid={tooLong || undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'h-8',
          field === 'price' && 'w-28',
          edited && 'border-info bg-info/5',
          (missing || tooLong) && 'border-destructive/50 bg-destructive/5',
        )}
      />
      {field === 'title' && (edited || tooLong) && (
        <p className={cn('text-xs', tooLong ? 'text-destructive' : 'text-muted-foreground')}>
          {value.length}/{maxTitle}
        </p>
      )}
    </div>
  )
}

/** Balde no título da coluna: repete um valor nas células vazias ou em todas. */
function FillColumn({
  attribute,
  onApply,
}: {
  attribute: CategoryAttribute
  onApply: (
    attribute: CategoryAttribute,
    value: ListingAttributeValue,
    mode: 'empty' | 'all',
  ) => void
}) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState<ListingAttributeValue>(EMPTY_VALUE(attribute.id))
  const apply = (mode: 'empty' | 'all') => {
    onApply(attribute, value, mode)
    setOpen(false)
    setValue(EMPTY_VALUE(attribute.id))
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Preencher a coluna ${attribute.name}`}
          title="Preencher a coluna"
        >
          <PaintBucket />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-3" align="start">
        <p className="text-sm font-medium">Preencher "{attribute.name}" nesta página</p>
        <AttributeGridCell
          attribute={attribute}
          value={value}
          onChange={setValue}
          label={`Valor para ${attribute.name}`}
        />
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={isEmpty(value)}
            onClick={() => apply('all')}
          >
            Em todas
          </Button>
          <Button size="sm" disabled={isEmpty(value)} onClick={() => apply('empty')}>
            Só nas vazias
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** Mostra um atributo opcional como coluna (ex.: Cor, Material). */
function AddColumn({
  options,
  onAdd,
}: {
  options: CategoryAttribute[]
  onAdd: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  if (options.length === 0) return null
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <Columns3 />
          Coluna
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="end">
        <Command>
          <CommandInput placeholder="Buscar atributo" />
          <CommandList>
            <CommandEmpty>Nenhum atributo encontrado.</CommandEmpty>
            <CommandGroup heading="Atributos opcionais">
              {options.map((a) => (
                <CommandItem
                  key={a.id}
                  value={`${a.name} ${a.id}`}
                  onSelect={() => {
                    onAdd(a.id)
                    setOpen(false)
                  }}
                >
                  {a.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

function without<T>(record: Record<string, T>, key: string): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([k]) => k !== key))
}

function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`
}
