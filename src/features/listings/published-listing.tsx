import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CircleOff, ExternalLink, LoaderCircle, Pencil, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ChannelBadge } from '@/components/channel-badge'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MoneyInput } from '@/components/money-input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { centsToInput, formatMoney, parseMoneyInput } from '@/lib/money'
import { useCan } from '@/features/auth/permissions'
import type { ProductDetail } from '@/features/catalog/catalog-api'
import { useMeliAccounts } from '@/features/integrations/use-integrations'
import { listingPriceLabel } from './listing-draft'
import { LISTING_TYPES, listingKeys, listingsApi, type ListingView } from './listings-api'
import { ListingStatusBadge } from './listing-status-badge'
import {
  itemCountLabel,
  itemStatusLabel,
  itemUrl,
  publishFailureOf,
  storedFailure,
} from './publication'
import { MlChangesAlert, PauseToggleButton, UpdateOnMlButton } from './published-actions'
import { CloseListingButton, PublishButton, PublishFailureAlert } from './publish-dialog'

const SINGLE = 'single'

/** /anuncios/:id de um anúncio já publicado: os itens no ML e o que faltou. */
export function PublishedListing({
  listing,
  product,
}: {
  listing: ListingView
  product: ProductDetail
}) {
  const queryClient = useQueryClient()
  const canPublish = useCan('listings.publish')
  /** Preços em edição (texto do campo) por variação; null = sem editar. */
  const [prices, setPrices] = useState<Record<string, string> | null>(null)
  const [saving, setSaving] = useState(false)
  const accounts = useMeliAccounts()
  const account = accounts.data?.find((a) => a.mlUserId === listing.mlUserId)
  const byVariant = new Map(listing.mlItems.map((i) => [i.variantId, i]))
  const variants = listing.variants.length > 0 ? listing.variants : null
  const missing = variants ? variants.filter((v) => !byVariant.has(v.id)) : []
  const closed = listing.status === 'closed'
  const failure = closed ? null : storedFailure(listing.publishError)
  const rows = variants ?? [
    { id: SINGLE, sku: listing.mlItems[0]?.sku ?? '', label: '', price: listing.price },
  ]

  function startEditing() {
    setPrices(Object.fromEntries(rows.map((r) => [r.id, centsToInput(r.price)])))
  }

  /** Salva os preços no anúncio e já leva ao Mercado Livre. */
  async function savePrices() {
    if (!prices) return
    const parsed = rows.map((r) => ({ id: r.id, price: parseMoneyInput(prices[r.id] ?? '') }))
    if (parsed.some((p) => !p.price || p.price <= 0)) {
      toast.error('Informe um preço válido para cada variação')
      return
    }
    setSaving(true)
    try {
      const saved = await listingsApi.update(listing.id, {
        version: listing.version,
        title: listing.title,
        categoryId: listing.categoryId,
        listingType: listing.listingType,
        freeShipping: listing.freeShipping,
        attributes: listing.attributes,
        variationMapping: listing.variationMapping,
        price: variants ? null : (parsed[0].price as number),
        variationPrices: variants
          ? parsed.map((p) => ({ variantId: p.id, price: p.price as number }))
          : undefined,
      })
      queryClient.setQueryData(listingKeys.detail(listing.id), saved)
      setPrices(null)
      try {
        queryClient.setQueryData(
          listingKeys.detail(listing.id),
          await listingsApi.updatePublished(listing.id),
        )
        toast.success('Preço atualizado')
      } catch (err) {
        // Salvo aqui, mas não no ML: o aviso de pendente fica na tela.
        toast.error(
          `Preço salvo, mas o Mercado Livre não atualizou: ${publishFailureOf(err).message}`,
        )
        void queryClient.invalidateQueries({ queryKey: listingKeys.detail(listing.id) })
      }
      void queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
    } catch (err) {
      toast.error(publishFailureOf(err).message)
    } finally {
      setSaving(false)
    }
  }

  const syncedAt = listing.mlSyncedAt
    ? new Date(listing.mlSyncedAt).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : null
  const publishedAt = listing.publishedAt
    ? new Date(listing.publishedAt).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : null

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <span className="inline-flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            <Link to="/anuncios" className="inline-flex items-center gap-1 hover:text-foreground">
              <ArrowLeft className="size-4" />
              Anúncios
            </Link>
            <span aria-hidden>·</span>
            <Link to={`/produtos/${listing.productId}`} className="hover:text-foreground">
              {product.name}
            </Link>
          </span>
        }
        title={
          <span className="flex flex-wrap items-center gap-2">
            {listing.title}
            <ChannelBadge channel="mercadolivre" className="text-sm" />
            <ListingStatusBadge status={listing.status} />
          </span>
        }
        description={[
          `${itemCountLabel(listing.mlItems.length)} no Mercado Livre`,
          account ? `conta ${account.nickname}` : null,
          publishedAt ? `publicado em ${publishedAt}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
        actions={
          !closed && (
            <>
              <CloseListingButton listing={listing} />
              <PauseToggleButton listing={listing} />
              <UpdateOnMlButton listing={listing} emphasis={listing.mlOutdated} />
              {missing.length > 0 && (
                <PublishButton
                  listing={listing}
                  label={`Publicar ${missing.length === 1 ? 'a variação que falta' : `as ${missing.length} variações que faltam`}`}
                />
              )}
            </>
          )
        }
      />

      {failure && (
        <PublishFailureAlert
          failure={failure}
          title={
            missing.length > 0
              ? `${missing.length === 1 ? '1 variação não foi publicada' : `${missing.length} variações não foram publicadas`}`
              : 'Última tentativa de publicação'
          }
        />
      )}

      <MlChangesAlert listing={listing} />

      {listing.mlOutdated && !closed && (
        <Alert>
          <RefreshCw />
          <AlertDescription>
            O produto ou o anúncio mudou depois do último envio ao Mercado Livre
            {syncedAt ? ` (${syncedAt})` : ''}. Use "Atualizar no Mercado Livre" para levar preço,
            fotos, ficha técnica, garantia e descrição atuais.
          </AlertDescription>
        </Alert>
      )}

      {closed && (
        <Alert>
          <CircleOff />
          <AlertDescription>
            Removido do Mercado Livre: ninguém mais vê nem compra este anúncio. Para vender de novo,
            crie um novo rascunho no produto.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <CardTitle>No Mercado Livre</CardTitle>
              <CardDescription>
                {variants
                  ? 'Cada variação é um anúncio da mesma família, com preço e estoque próprios.'
                  : 'O anúncio criado a partir deste produto.'}{' '}
                O estoque vai sozinho a cada mudança. Título, categoria e tipo de anúncio não mudam
                depois de publicar.
              </CardDescription>
            </div>
            {canPublish && !closed && !prices && (
              <Button type="button" variant="outline" size="sm" onClick={startEditing}>
                <Pencil />
                {variants ? 'Editar preços' : 'Editar preço'}
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{variants ? 'Variação' : 'SKU'}</TableHead>
                  <TableHead className="hidden sm:table-cell">Código no ML</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="text-right">Preço</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((v) => {
                  const item = variants ? byVariant.get(v.id) : listing.mlItems[0]
                  return (
                    <TableRow key={v.id}>
                      <TableCell>
                        <div className="font-medium">{v.label || v.sku}</div>
                        {v.label && <div className="text-xs text-muted-foreground">{v.sku}</div>}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {item ? (
                          <a
                            href={itemUrl(item)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-sm underline-offset-4 hover:underline"
                          >
                            {item.mlItemId}
                            <ExternalLink className="size-3.5" />
                          </a>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {item ? (
                          <Badge variant="outline">{itemStatusLabel(item.status)}</Badge>
                        ) : (
                          <Badge variant="outline" className="border-dashed text-muted-foreground">
                            Não publicada
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {prices ? (
                          <div className="ml-auto w-36">
                            <MoneyInput
                              value={prices[v.id] ?? ''}
                              onChange={(e) => setPrices({ ...prices, [v.id]: e.target.value })}
                              aria-label={`Preço de ${v.label || v.sku}`}
                              disabled={saving}
                            />
                          </div>
                        ) : (
                          formatMoney(v.price)
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            {prices && (
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                <span className="mr-auto text-xs text-muted-foreground">
                  O novo preço é enviado ao Mercado Livre ao salvar.
                </span>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPrices(null)}
                  disabled={saving}
                >
                  Cancelar
                </Button>
                <Button type="button" onClick={savePrices} disabled={saving}>
                  {saving && <LoaderCircle className="animate-spin" />}
                  {saving ? 'Enviando...' : 'Salvar e enviar'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 pt-6">
            <ProductThumbnail
              url={product.images[0]?.url}
              alt={listing.title}
              className="aspect-square size-auto w-full rounded-lg"
            />
            <p className="line-clamp-2 font-medium">{listing.title}</p>
            <p className="text-2xl font-semibold">
              {listingPriceLabel({ price: listing.price, variants: listing.variants })}
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">
                {LISTING_TYPES.find((t) => t.value === listing.listingType)?.label}
              </Badge>
              {listing.freeShipping && (
                <Badge className="bg-success text-success-foreground">Frete grátis</Badge>
              )}
            </div>
            {listing.categoryPath.length > 0 && (
              <p className="text-sm text-muted-foreground">{listing.categoryPath.join(' › ')}</p>
            )}
            {listing.mlItems[0] && (
              <a
                href={itemUrl(listing.mlItems[0])}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
              >
                Ver no Mercado Livre
                <ExternalLink className="size-3.5" />
              </a>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
