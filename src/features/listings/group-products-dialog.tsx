import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert, Info, LoaderCircle, PackagePlus, Plus, X } from 'lucide-react'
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
import { Skeleton } from '@/components/ui/skeleton'
import { catalogKeys } from '@/features/catalog/use-catalog'
import { inventoryKeys } from '@/features/inventory/use-inventory'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  importedApi,
  importedKeys,
  type GroupInput,
  type GroupReport,
  type GroupSuggestion,
  type ImportedItem,
} from './imported-items-api'
import {
  groupDraftErrors,
  groupSummary,
  hasGroupErrors,
  MAX_GROUP_ATTRIBUTES,
  MIN_GROUP_ITEMS,
  normalizeSkuInput,
  type GroupDraft,
} from './imported-items'

interface GroupProductsDialogProps {
  /** Anúncios escolhidos; null fecha o diálogo. */
  items: ImportedItem[] | null
  onClose: () => void
}

/**
 * Junta vários anúncios (no ML atual, cada variação é um anúncio) num produto
 * do catálogo com variações: cada anúncio vira uma variação e fica vinculado.
 */
export function GroupProductsDialog({ items, onClose }: GroupProductsDialogProps) {
  return (
    <Dialog open={!!items} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        {items && <Loader key={items.map((i) => i.id).join(',')} items={items} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

function Loader({ items, onClose }: { items: ImportedItem[]; onClose: () => void }) {
  const ids = items.map((i) => i.id)
  const suggestion = useQuery({
    // Fora de importedKeys.all: criar o produto atualiza a lista, e a
    // sugestão não pode ser lida de novo (os anúncios já estariam vinculados).
    queryKey: ['meli-imported-group-suggest', ids],
    queryFn: () => importedApi.suggestGroup(ids),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    gcTime: 0,
    retry: false,
  })
  return (
    <>
      <DialogHeader>
        <DialogTitle>Juntar num produto com variações</DialogTitle>
        <DialogDescription>
          Cada anúncio vira uma variação do mesmo produto (ex.: Cor Azul, Tamanho M) e fica
          vinculado a ela. Os dados do produto vêm do primeiro anúncio; fotos, preço e código de
          barras, de cada um.
        </DialogDescription>
      </DialogHeader>
      {suggestion.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : suggestion.isError ? (
        <>
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>
              {suggestion.error instanceof ApiError
                ? suggestion.error.message
                : 'Não foi possível ler os anúncios no Mercado Livre'}
            </AlertDescription>
          </Alert>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Fechar
            </Button>
          </DialogFooter>
        </>
      ) : (
        <GroupForm suggestion={suggestion.data} onClose={onClose} />
      )}
    </>
  )
}

function GroupForm({ suggestion, onClose }: { suggestion: GroupSuggestion; onClose: () => void }) {
  const queryClient = useQueryClient()
  const usable = suggestion.items.filter((i) => !i.error)
  const unusable = suggestion.items.filter((i) => i.error)
  const [draft, setDraft] = useState<GroupDraft>(() => {
    const attributes = suggestion.attributes.length > 0 ? suggestion.attributes : ['']
    return {
      name: suggestion.name,
      attributes,
      items: usable.map((i) => ({
        id: i.id,
        mlSku: i.sku,
        sku: i.suggestedSku ?? '',
        values: attributes.map((_, n) => i.values[n] ?? ''),
      })),
    }
  })
  const [initialStock, setInitialStock] = useState(true)
  const [touched, setTouched] = useState(false)
  /** Prévia (conferida) ou resultado. Editar descarta a prévia. */
  const [report, setReport] = useState<GroupReport | null>(null)

  const errors = groupDraftErrors(draft)
  const invalid = hasGroupErrors(errors)
  const byId = new Map(usable.map((i) => [i.id, i]))
  const resultById = new Map(report?.items.map((r) => [r.id, r]))
  const finished = report && !report.dryRun && report.status === 'created'
  const needsSku = draft.items.some((i) => !i.mlSku)

  const input = (): GroupInput => ({
    name: draft.name.trim(),
    attributes: draft.attributes.map((a) => a.trim()),
    items: draft.items.map((i) => ({
      id: i.id,
      values: i.values.map((v) => v.trim()),
      ...(!i.mlSku && { sku: normalizeSkuInput(i.sku) }),
    })),
  })

  const preview = useMutation({
    mutationFn: () => importedApi.previewGroup(input()),
    onSuccess: setReport,
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível conferir o produto'),
  })
  const create = useMutation({
    mutationFn: () => importedApi.createGroup(input(), initialStock),
    onSuccess: (result) => {
      setReport(result)
      if (result.status === 'created') toast.success(groupSummary(result))
      else toast.error(groupSummary(result))
      if (result.stockError) toast.warning(result.stockError)
      void queryClient.invalidateQueries({ queryKey: importedKeys.all })
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
      void queryClient.invalidateQueries({ queryKey: inventoryKeys.all })
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível criar o produto'),
  })
  const busy = preview.isPending || create.isPending
  const locked = busy || !!finished

  function change(next: Partial<GroupDraft>) {
    setDraft((prev) => ({ ...prev, ...next }))
    setReport(null)
  }
  function setItem(id: string, patch: Partial<GroupDraft['items'][number]>) {
    change({ items: draft.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })
  }
  function addAttribute() {
    change({
      attributes: [...draft.attributes, ''],
      items: draft.items.map((i) => ({ ...i, values: [...i.values, ''] })),
    })
  }
  function removeAttribute(n: number) {
    change({
      attributes: draft.attributes.filter((_, k) => k !== n),
      items: draft.items.map((i) => ({ ...i, values: i.values.filter((_, k) => k !== n) })),
    })
  }

  if (usable.length < MIN_GROUP_ITEMS) {
    return (
      <>
        <UnusableList items={unusable} />
        <Alert>
          <Info />
          <AlertDescription>
            Escolha ao menos {MIN_GROUP_ITEMS} anúncios sem vínculo e sem variações.
          </AlertDescription>
        </Alert>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Fechar
          </Button>
        </DialogFooter>
      </>
    )
  }

  return (
    <>
      <Field data-invalid={touched && !!errors.name}>
        <FieldLabel htmlFor="group-name">Nome do produto</FieldLabel>
        <Input
          id="group-name"
          value={draft.name}
          maxLength={150}
          disabled={locked}
          aria-invalid={touched && !!errors.name}
          onChange={(e) => change({ name: e.target.value })}
        />
        {touched && errors.name && <FieldError>{errors.name}</FieldError>}
      </Field>

      <div className="-mx-1 max-h-[45vh] overflow-auto px-1">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="pb-2 font-medium">Anúncio</th>
              <th className="w-36 pb-2 pl-2 font-medium">SKU</th>
              {draft.attributes.map((attr, n) => (
                <th key={n} className="w-32 pb-2 pl-2 align-bottom font-medium">
                  <div className="flex items-center gap-1">
                    <Input
                      className="h-8"
                      value={attr}
                      placeholder={n === 0 ? 'Ex.: Cor' : 'Ex.: Tamanho'}
                      aria-label={`Atributo ${n + 1}`}
                      maxLength={30}
                      disabled={locked}
                      onChange={(e) =>
                        change({
                          attributes: draft.attributes.map((a, k) =>
                            k === n ? e.target.value : a,
                          ),
                        })
                      }
                    />
                    {draft.attributes.length > 1 && (
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        aria-label={`Remover o atributo ${attr || n + 1}`}
                        disabled={locked}
                        onClick={() => removeAttribute(n)}
                      >
                        <X />
                      </Button>
                    )}
                  </div>
                </th>
              ))}
              {draft.attributes.length < MAX_GROUP_ATTRIBUTES && (
                <th className="w-10 pb-2 pl-2 align-bottom">
                  <Button
                    size="icon-sm"
                    variant="outline"
                    aria-label="Adicionar atributo"
                    title="Adicionar atributo"
                    disabled={locked}
                    onClick={addAttribute}
                  >
                    <Plus />
                  </Button>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {draft.items.map((row) => {
              const item = byId.get(row.id)
              const result = resultById.get(row.id)
              const error = touched ? errors.items[row.id] : null
              const message = result?.status === 'error' ? result.message : error
              return (
                <tr key={row.id} className="border-t align-top">
                  <td className="py-2">
                    <div className="flex items-center gap-2">
                      <ProductThumbnail url={item?.thumbnail ?? null} alt="" />
                      <div className="min-w-0">
                        <p className="max-w-56 truncate font-medium">{item?.title}</p>
                        <p className="font-mono text-xs text-muted-foreground">{item?.mlItemId}</p>
                      </div>
                    </div>
                    {message && (
                      <p className="mt-1 flex items-start gap-1 text-xs text-destructive">
                        <CircleAlert className="mt-0.5 size-3 shrink-0" />
                        {message}
                      </p>
                    )}
                  </td>
                  <td className="py-2 pl-2">
                    {row.mlSku ? (
                      <span className="font-mono text-xs">{row.mlSku}</span>
                    ) : (
                      <Input
                        className="h-8 font-mono uppercase"
                        value={row.sku}
                        maxLength={60}
                        placeholder="SKU"
                        aria-label={`SKU de ${item?.title}`}
                        disabled={locked}
                        onChange={(e) => setItem(row.id, { sku: e.target.value })}
                      />
                    )}
                  </td>
                  {draft.attributes.map((attr, n) => (
                    <td key={n} className="py-2 pl-2">
                      <Input
                        className="h-8"
                        value={row.values[n] ?? ''}
                        maxLength={50}
                        aria-label={`${attr || `Atributo ${n + 1}`} de ${item?.title}`}
                        disabled={locked}
                        onChange={(e) =>
                          setItem(row.id, {
                            values: row.values.map((v, k) => (k === n ? e.target.value : v)),
                          })
                        }
                      />
                    </td>
                  ))}
                  {draft.attributes.length < MAX_GROUP_ATTRIBUTES && <td />}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {touched && errors.attributes && (
        <p className="text-sm text-destructive">{errors.attributes}</p>
      )}

      <UnusableList items={unusable} />

      {!finished && needsSku && (
        <Alert>
          <Info />
          <AlertDescription>
            O anúncio sem SKU recebe o SKU informado também no Mercado Livre, para que os pedidos
            cheguem com ele.
          </AlertDescription>
        </Alert>
      )}

      {!finished && (
        <Field orientation="horizontal">
          <Checkbox
            id="group-initial-stock"
            checked={initialStock}
            onCheckedChange={(c) => setInitialStock(c === true)}
            disabled={busy}
          />
          <FieldLabel htmlFor="group-initial-stock" className="font-normal">
            Lançar a quantidade de cada anúncio no Mercado Livre como entrada no estoque da variação
          </FieldLabel>
        </Field>
      )}

      {report && (
        <p
          className={cn('text-sm font-medium', report.status === 'error' && 'text-destructive')}
          role="status"
        >
          {groupSummary(report)}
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
            {report?.dryRun && report.status === 'create' ? (
              <Button onClick={() => create.mutate()} disabled={busy}>
                {create.isPending ? <LoaderCircle className="animate-spin" /> : <PackagePlus />}
                Criar e vincular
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

function UnusableList({ items }: { items: GroupSuggestion['items'] }) {
  if (items.length === 0) return null
  return (
    <div className="space-y-1 rounded-lg border border-dashed p-3 text-sm">
      <p className="font-medium">Ficam de fora</p>
      <ul className="space-y-1">
        {items.map((i) => (
          <li key={i.id} className="text-muted-foreground">
            <span className="font-mono text-xs">{i.mlItemId}</span> {i.title}:{' '}
            <span className="text-destructive">{i.error}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
