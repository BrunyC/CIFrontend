import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { LoaderCircle, Search, Upload } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { catalogApi } from '@/features/catalog/catalog-api'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { ApiError } from '@/lib/api'
import { formatMoneyRange } from '@/lib/money'
import { nuvemshopListingsApi } from './nuvemshop-api'

const PAGE_SIZE = 10

/**
 * Escolhe produtos do catálogo e põe na fila para publicar numa loja. Os que
 * já estão na loja são atualizados (a mesma ação de "Atualizar na loja").
 */
export function NuvemshopPublishDialog({
  open,
  onOpenChange,
  stores,
  defaultStoreId,
  onQueued,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Lojas conectadas. */
  stores: Array<{ storeId: string; name: string }>
  /** Loja do filtro da lista, se houver. */
  defaultStoreId?: string
  onQueued: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        {/* Montado só aberto: cada abertura começa sem seleção. */}
        {open && (
          <PublishForm
            stores={stores}
            defaultStoreId={defaultStoreId}
            onDone={() => {
              onOpenChange(false)
              onQueued()
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function PublishForm({
  stores,
  defaultStoreId,
  onDone,
}: {
  stores: Array<{ storeId: string; name: string }>
  defaultStoreId?: string
  onDone: () => void
}) {
  const [storeId, setStoreId] = useState(
    stores.find((s) => s.storeId === defaultStoreId)?.storeId ?? stores[0]?.storeId ?? '',
  )
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search.trim())
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [sending, setSending] = useState(false)
  /** Cria ocultos os que ainda não estão na loja. */
  const [hidden, setHidden] = useState(false)

  const products = useQuery({
    queryKey: ['catalog', 'products', 'nuvemshop-publish', debounced, page],
    queryFn: ({ signal }) =>
      catalogApi.list(
        { search: debounced || undefined, status: 'active', page, pageSize: PAGE_SIZE },
        signal,
      ),
    placeholderData: keepPreviousData,
  })
  const items = products.data?.items ?? []
  const totalPages = products.data ? Math.max(1, Math.ceil(products.data.total / PAGE_SIZE)) : 1

  function toggle(id: string, checked: boolean) {
    const next = new Set(selected)
    if (checked) next.add(id)
    else next.delete(id)
    setSelected(next)
  }

  async function publish() {
    setSending(true)
    try {
      const { queued } = await nuvemshopListingsApi.bulkPublish(
        storeId,
        [...selected],
        hidden ? { visible: false } : {},
      )
      toast.success(
        `${queued === 1 ? '1 produto' : `${queued} produtos`} na fila para publicar. Acompanhe na lista.`,
      )
      onDone()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível publicar.')
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Publicar produtos na Nuvemshop</DialogTitle>
        <DialogDescription>
          Escolha os produtos do catálogo. Eles são enviados em segundo plano e ficam à venda na
          loja assim que chegam; os que já estão lá são atualizados.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-3 sm:flex-row">
        <InputGroup className="sm:flex-1">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            placeholder="Buscar por nome ou SKU"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            aria-label="Buscar produtos do catálogo"
          />
        </InputGroup>
        {stores.length > 1 && (
          <Select value={storeId} onValueChange={setStoreId}>
            <SelectTrigger className="sm:w-56" aria-label="Loja">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {stores.map((s) => (
                <SelectItem key={s.storeId} value={s.storeId}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <ul className="max-h-96 divide-y overflow-y-auto rounded-md border">
        {products.isPending
          ? Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="p-3">
                <Skeleton className="h-10 w-full" />
              </li>
            ))
          : items.length === 0 && (
              <li className="p-6 text-center text-sm text-muted-foreground">
                Nenhum produto ativo encontrado.
              </li>
            )}
        {items.map((p) => {
          const id = `publicar-${p.id}`
          return (
            <li key={p.id} className="flex items-center gap-3 px-3 py-2">
              <Checkbox
                id={id}
                checked={selected.has(p.id)}
                onCheckedChange={(c) => toggle(p.id, c === true)}
              />
              <label htmlFor={id} className="flex min-w-0 flex-1 items-center gap-3 text-sm">
                <ProductThumbnail url={p.imageUrl} alt={p.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="block truncate text-muted-foreground">
                    {p.skus[0]}
                    {p.skus.length > 1 && ` +${p.skus.length - 1}`}
                  </span>
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {formatMoneyRange(p.priceMin, p.priceMax)}
                </span>
              </label>
            </li>
          )
        })}
      </ul>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {selected.size === 0
            ? 'Nenhum selecionado'
            : selected.size === 1
              ? '1 selecionado'
              : `${selected.size} selecionados`}
        </span>
        {totalPages > 1 && (
          <span className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Anterior
            </Button>
            {page} de {totalPages}
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Próxima
            </Button>
          </span>
        )}
      </div>

      <div className="flex items-start gap-2">
        <Checkbox
          id="publicar-oculto"
          checked={hidden}
          onCheckedChange={(c) => setHidden(c === true)}
          className="mt-0.5"
        />
        <Label htmlFor="publicar-oculto" className="font-normal text-muted-foreground">
          Publicar ocultos: as páginas são criadas, mas só aparecem na loja quando você mostrar. Os
          que já estão na loja mantêm a visibilidade de lá.
        </Label>
      </div>

      <DialogFooter>
        <Button
          onClick={() => void publish()}
          disabled={sending || selected.size === 0 || !storeId}
        >
          {sending ? <LoaderCircle className="animate-spin" /> : <Upload />}
          {selected.size > 1 ? `Publicar ${selected.size} produtos` : 'Publicar'}
        </Button>
      </DialogFooter>
    </>
  )
}
