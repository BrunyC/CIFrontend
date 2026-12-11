import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert, CircleCheck, Info, Link2, LoaderCircle, PackagePlus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { inventoryKeys } from '@/features/inventory/use-inventory'
import { catalogKeys } from '@/features/catalog/use-catalog'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  importedApi,
  importedKeys,
  type ImportedItem,
  type ProductFromItemInput,
  type ProductFromItemResult,
  type ProductsFromItemsReport,
} from './imported-items-api'
import { createSummary, normalizeSkuInput, skuInputError } from './imported-items'

const NAME_MAX = 150

interface CreateProductsDialogProps {
  /** Anúncios escolhidos; null fecha o diálogo. */
  items: ImportedItem[] | null
  onClose: () => void
}

/**
 * Cria no catálogo os produtos dos anúncios importados (dados e fotos do
 * anúncio) e já os vincula. Primeiro confere, depois cria.
 */
export function CreateProductsDialog({ items, onClose }: CreateProductsDialogProps) {
  return (
    <Dialog open={!!items} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        {items && (
          <CreateForm key={items.map((i) => i.id).join(',')} items={items} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  )
}

/** Variações do anúncio que estão sem SKU no Mercado Livre. */
function missingVariations(item: ImportedItem) {
  return item.variationCount > 0 ? item.variations.filter((v) => !v.sku) : []
}

interface VariationDraft {
  sku: string
  edited?: boolean
  suggested?: boolean
}

interface VariationField {
  key: string
  label: string
  draft: VariationDraft
  error: string | null
}

interface Draft {
  name: string
  sku: string
  /** O vendedor mexeu no SKU (a sugestão deixa de valer). */
  edited?: boolean
  /** O SKU mostrado é o sugerido. */
  suggested?: boolean
}

function CreateForm({ items, onClose }: { items: ImportedItem[]; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [stored, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(items.map((i) => [i.id, { name: i.title, sku: i.sku ?? '' }])),
  )
  const [initialStock, setInitialStock] = useState(true)
  const [touched, setTouched] = useState(false)
  /** Prévia (conferida) ou resultado (criado). Editar descarta a prévia. */
  const [report, setReport] = useState<ProductsFromItemsReport | null>(null)

  /** Variações sem SKU no ML (chave "anúncio:variação"): recebem o SKU digitado. */
  const [variationStored, setVariationStored] = useState<Record<string, VariationDraft>>({})
  const needsSku = items.filter(
    (i) => (!i.sku && i.variationCount === 0) || missingVariations(i).length > 0,
  )
  const needsSkuIds = needsSku.map((i) => i.id)
  const suggestions = useQuery({
    queryKey: ['meli-imported-sku-suggestions', needsSkuIds],
    queryFn: () => importedApi.suggestSkus(needsSkuIds),
    enabled: needsSkuIds.length > 0,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  })
  // Enquanto o vendedor não mexe no SKU, vale o sugerido.
  const suggestedSku = new Map(
    suggestions.data?.map((s) => [s.mlVariationId ? `${s.id}:${s.mlVariationId}` : s.id, s.sku]),
  )
  const variationDrafts: Record<string, VariationDraft> = Object.fromEntries(
    items.flatMap((i) =>
      missingVariations(i).map((v) => {
        const key = `${i.id}:${v.mlVariationId}`
        const draft = variationStored[key] ?? { sku: '' }
        const sku = suggestedSku.get(key)
        return [key, !draft.edited && sku ? { sku, suggested: true } : draft]
      }),
    ),
  )
  const drafts: Record<string, Draft> = Object.fromEntries(
    items.map((i) => {
      const draft = stored[i.id]
      const sku = suggestedSku.get(i.id)
      return [i.id, !draft.edited && sku ? { ...draft, sku, suggested: true } : draft]
    }),
  )
  const errors = Object.fromEntries(
    items.map((i) => {
      const draft = drafts[i.id]
      const name = draft.name.trim()
      return [
        i.id,
        {
          name:
            name.length < 2 || name.length > NAME_MAX
              ? `O nome deve ter entre 2 e ${NAME_MAX} caracteres`
              : null,
          sku: i.sku || i.variationCount > 0 ? null : skuInputError(draft.sku),
        },
      ]
    }),
  )
  const variationErrors = Object.fromEntries(
    Object.entries(variationDrafts).map(([key, d]) => [key, skuInputError(d.sku)]),
  )
  const invalid =
    Object.values(errors).some((e) => e.name || e.sku) ||
    Object.values(variationErrors).some(Boolean)

  const inputs = (): ProductFromItemInput[] =>
    items.map((i) => ({
      id: i.id,
      name: drafts[i.id].name.trim(),
      ...(!i.sku && i.variationCount === 0 && { sku: normalizeSkuInput(drafts[i.id].sku) }),
      ...(missingVariations(i).length > 0 && {
        variationSkus: missingVariations(i).map((v) => ({
          mlVariationId: v.mlVariationId,
          sku: normalizeSkuInput(variationDrafts[`${i.id}:${v.mlVariationId}`].sku),
        })),
      }),
    }))

  const preview = useMutation({
    mutationFn: () => importedApi.previewProducts(inputs()),
    onSuccess: setReport,
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível conferir os anúncios'),
  })
  const create = useMutation({
    mutationFn: () => {
      const ok = new Set(
        report?.items.filter((r) => r.status === 'create' || r.status === 'link').map((r) => r.id),
      )
      return importedApi.createProducts(
        inputs().filter((i) => ok.has(i.id)),
        initialStock,
      )
    },
    onSuccess: (result) => {
      setReport(result)
      const done = result.items.some((i) => i.status === 'created' || i.status === 'linked')
      if (done) toast.success(createSummary(result))
      else toast.error('Nenhum produto foi criado: veja o motivo em cada anúncio')
      if (result.stockError) toast.warning(result.stockError)
      void queryClient.invalidateQueries({ queryKey: importedKeys.all })
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
      void queryClient.invalidateQueries({ queryKey: inventoryKeys.all })
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível criar os produtos'),
  })

  function editVariation(key: string, sku: string) {
    setVariationStored((prev) => ({ ...prev, [key]: { sku, edited: true } }))
    setReport(null)
  }

  function edit(id: string, patch: Partial<Draft>) {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch, ...('sku' in patch && { edited: true }) },
    }))
    setReport(null)
  }

  const finished = report && !report.dryRun
  const resultById = new Map(report?.items.map((r) => [r.id, r]))
  const ready = report?.dryRun
    ? report.items.filter((r) => r.status === 'create' || r.status === 'link').length
    : 0
  const busy = preview.isPending || create.isPending

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {items.length === 1
            ? 'Criar produto do anúncio'
            : `Criar produtos de ${items.length} anúncios`}
        </DialogTitle>
        <DialogDescription>
          O produto é cadastrado no catálogo com o título, o preço, as fotos, a marca, o modelo, o
          código de barras, a garantia e as medidas do anúncio, e o anúncio fica vinculado a ele. Os
          dados fiscais você completa depois, no produto.
        </DialogDescription>
      </DialogHeader>

      <ul className="-mx-1 max-h-[50vh] space-y-3 overflow-y-auto px-1">
        {items.map((item) => (
          <ItemFields
            key={item.id}
            item={item}
            draft={drafts[item.id]}
            errors={touched ? errors[item.id] : { name: null, sku: null }}
            variations={missingVariations(item).map((v) => {
              const key = `${item.id}:${v.mlVariationId}`
              return {
                key,
                label: v.label,
                draft: variationDrafts[key],
                error: touched ? variationErrors[key] : null,
              }
            })}
            onVariationChange={editVariation}
            result={resultById.get(item.id)}
            disabled={busy || !!finished}
            onChange={(patch) => edit(item.id, patch)}
          />
        ))}
      </ul>

      {!finished && needsSku.length > 0 && (
        <Alert>
          <Info />
          <AlertDescription>
            {needsSku.length === 1 ? 'O anúncio sem SKU recebe' : 'Os anúncios sem SKU recebem'} o
            SKU informado também no Mercado Livre (inclusive nas variações sem SKU), para que os
            pedidos cheguem com ele. Se o SKU de um anúncio simples já for de um produto do
            catálogo, o anúncio só é vinculado a esse produto.
          </AlertDescription>
        </Alert>
      )}

      {!finished && (
        <Field orientation="horizontal">
          <Checkbox
            id="initial-stock"
            checked={initialStock}
            onCheckedChange={(c) => setInitialStock(c === true)}
            disabled={busy}
          />
          <FieldLabel htmlFor="initial-stock" className="font-normal">
            Lançar a quantidade do anúncio no Mercado Livre como entrada no estoque dos produtos
            criados
          </FieldLabel>
        </Field>
      )}

      {report && (
        <p className="text-sm font-medium" role="status">
          {createSummary(report)}
          {finished && report.imageImportId && (
            <span className="font-normal text-muted-foreground">
              {' '}
              · as fotos estão sendo baixadas em segundo plano
            </span>
          )}
        </p>
      )}

      <DialogFooter>
        {finished ? (
          <Button onClick={onClose}>Concluir</Button>
        ) : (
          <>
            <Button variant="outline" onClick={onClose} disabled={busy}>
              Cancelar
            </Button>
            {report?.dryRun && ready > 0 ? (
              <Button onClick={() => create.mutate()} disabled={busy}>
                {create.isPending ? <LoaderCircle className="animate-spin" /> : <PackagePlus />}
                {ready === 1 ? 'Criar e vincular' : `Criar e vincular ${ready}`}
              </Button>
            ) : (
              <Button
                onClick={() => {
                  setTouched(true)
                  if (!invalid) preview.mutate()
                }}
                disabled={busy || (touched && invalid)}
              >
                {preview.isPending && <LoaderCircle className="animate-spin" />}
                Conferir
              </Button>
            )}
          </>
        )}
      </DialogFooter>
    </>
  )
}

const RESULT_ICON = {
  create: CircleCheck,
  created: CircleCheck,
  link: Link2,
  linked: Link2,
  error: CircleAlert,
} as const

function ItemFields({
  item,
  draft,
  errors,
  result,
  disabled,
  onChange,
  variations,
  onVariationChange,
}: {
  item: ImportedItem
  draft: Draft
  errors: { name: string | null; sku: string | null }
  variations: VariationField[]
  onVariationChange: (key: string, sku: string) => void
  result: ProductFromItemResult | undefined
  disabled: boolean
  onChange: (patch: Partial<Draft>) => void
}) {
  const Icon = result ? RESULT_ICON[result.status] : null
  return (
    <li className="space-y-2 rounded-lg border p-3">
      <div className="flex items-center gap-3">
        <ProductThumbnail url={item.thumbnail} alt="" />
        <div className="min-w-0 text-sm">
          <p className="truncate font-medium">{item.title}</p>
          <p className="font-mono text-xs text-muted-foreground">{item.mlItemId}</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor={`name-${item.id}`}>Nome do produto</FieldLabel>
          <Input
            id={`name-${item.id}`}
            value={draft.name}
            maxLength={NAME_MAX}
            disabled={disabled}
            aria-invalid={!!errors.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
          {errors.name && <FieldError>{errors.name}</FieldError>}
        </Field>
        {item.variationCount > 0 ? (
          <Field>
            <FieldLabel>SKU</FieldLabel>
            <p className="text-sm text-muted-foreground">
              {item.variationCount} {item.variationCount === 1 ? 'variação' : 'variações'}
              {variations.length === 0
                ? ', cada uma com o SKU do Mercado Livre'
                : `, ${variations.length} sem SKU no Mercado Livre`}
            </p>
          </Field>
        ) : (
          <Field data-invalid={!!errors.sku}>
            <FieldLabel htmlFor={`sku-${item.id}`}>SKU</FieldLabel>
            <Input
              id={`sku-${item.id}`}
              className="font-mono uppercase"
              value={draft.sku}
              maxLength={60}
              disabled={disabled || !!item.sku}
              placeholder="Ex.: CANECA-300"
              aria-invalid={!!errors.sku}
              onChange={(e) => onChange({ sku: e.target.value })}
            />
            {errors.sku ? (
              <FieldError>{errors.sku}</FieldError>
            ) : (
              draft.suggested && (
                <p className="text-xs text-muted-foreground">Sugerido pelo título: confira</p>
              )
            )}
          </Field>
        )}
      </div>
      {variations.length > 0 && (
        <div className="space-y-2 rounded-md bg-muted/50 p-2">
          <p className="text-xs text-muted-foreground">
            SKU das variações sem SKU (gravado também no Mercado Livre):
          </p>
          {variations.map((v) => (
            <Field
              key={v.key}
              data-invalid={!!v.error}
              className="grid gap-1 sm:grid-cols-[1fr_12rem] sm:items-center"
            >
              <FieldLabel htmlFor={`sku-${v.key}`} className="font-normal">
                {v.label || 'Variação'}
              </FieldLabel>
              <div>
                <Input
                  id={`sku-${v.key}`}
                  className="font-mono uppercase"
                  value={v.draft.sku}
                  maxLength={60}
                  disabled={disabled}
                  aria-invalid={!!v.error}
                  onChange={(e) => onVariationChange(v.key, e.target.value)}
                />
                {v.error ? (
                  <FieldError>{v.error}</FieldError>
                ) : (
                  v.draft.suggested && (
                    <p className="text-xs text-muted-foreground">Sugerido: confira</p>
                  )
                )}
              </div>
            </Field>
          ))}
        </div>
      )}
      {result && Icon && (
        <p
          className={cn(
            'flex items-start gap-2 text-sm',
            result.status === 'error' ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          <Icon
            className={cn(
              'mt-0.5 size-4 shrink-0',
              (result.status === 'create' || result.status === 'created') && 'text-success',
            )}
          />
          <span>{resultText(result)}</span>
        </p>
      )}
    </li>
  )
}

function resultText(result: ProductFromItemResult): string {
  const parts = [
    result.variants > 0 && `${result.variants} ${result.variants === 1 ? 'variação' : 'variações'}`,
    result.images > 0 && `${result.images} ${result.images === 1 ? 'foto' : 'fotos'}`,
  ].filter(Boolean)
  const photos = parts.length > 0 ? ` com ${parts.join(' e ')}` : ''
  switch (result.status) {
    case 'create':
      return `Pronto para criar${photos}.`
    case 'created':
      return `Produto criado e vinculado${
        result.stockEntry ? `; ${result.stockEntry} no estoque` : ''
      }.`
    case 'link':
      return result.message ?? 'O anúncio será vinculado ao produto deste SKU.'
    case 'linked':
      return 'Anúncio vinculado ao produto deste SKU.'
    case 'error':
      return result.message ?? 'Não foi possível criar.'
  }
}
