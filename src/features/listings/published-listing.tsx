import { ArrowLeft, CircleOff, ExternalLink } from 'lucide-react'
import { Link } from 'react-router'
import { ChannelBadge } from '@/components/channel-badge'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatMoney } from '@/lib/money'
import type { ProductDetail } from '@/features/catalog/catalog-api'
import { useMeliAccounts } from '@/features/integrations/use-integrations'
import { listingPriceLabel } from './listing-draft'
import { LISTING_TYPES, type ListingView } from './listings-api'
import { ListingStatusBadge } from './listing-status-badge'
import { itemCountLabel, itemStatusLabel, itemUrl, storedFailure } from './publication'
import { CloseListingButton, PublishButton, PublishFailureAlert } from './publish-dialog'

/** /anuncios/:id de um anúncio já publicado: os itens no ML e o que faltou. */
export function PublishedListing({
  listing,
  product,
}: {
  listing: ListingView
  product: ProductDetail
}) {
  const accounts = useMeliAccounts()
  const account = accounts.data?.find((a) => a.mlUserId === listing.mlUserId)
  const byVariant = new Map(listing.mlItems.map((i) => [i.variantId, i]))
  const variants = listing.variants.length > 0 ? listing.variants : null
  const missing = variants ? variants.filter((v) => !byVariant.has(v.id)) : []
  const closed = listing.status === 'closed'
  const failure = closed ? null : storedFailure(listing.publishError)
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
          <CardHeader>
            <CardTitle>No Mercado Livre</CardTitle>
            <CardDescription>
              {variants
                ? 'Cada variação é um anúncio da mesma família, com preço e estoque próprios.'
                : 'O anúncio criado a partir deste produto.'}{' '}
              Alterações de preço e estoque ainda não são enviadas ao Mercado Livre: ajuste por lá
              por enquanto.
            </CardDescription>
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
                {(
                  variants ?? [
                    { id: '', sku: listing.mlItems[0]?.sku ?? '', label: '', price: listing.price },
                  ]
                ).map((v) => {
                  const item = variants ? byVariant.get(v.id) : listing.mlItems[0]
                  return (
                    <TableRow key={v.id || 'single'}>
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
                        {formatMoney(v.price)}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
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
