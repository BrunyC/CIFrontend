import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, ChevronRight, LoaderCircle, Megaphone, Plus, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ChannelBadge } from '@/components/channel-badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { listingPriceLabel } from './listing-draft'
import { listingKeys, listingsApi } from './listings-api'
import { ListingStatusBadge } from './listing-status-badge'
import { ReadinessBadge } from './readiness-badge'

/**
 * Card "Anúncios" no cadastro do produto: lista e cria rascunhos de anúncio do
 * Mercado Livre. Se o produto já tem rascunho, o botão principal leva a ele, para
 * não criar duplicados sem querer; criar outro (ex.: Clássico e Premium) continua possível.
 *
 * Quando o produto muda depois do rascunho (nome, preços, variações, marca ou
 * modelo), mostra as alterações e o botão "Atualizar rascunho", que as leva ao
 * rascunho sem desfazer o que foi alterado só no anúncio.
 */
export function ProductListingsCard({
  productId,
  archived,
  dirty,
}: {
  productId: string
  archived: boolean
  /** O produto tem alterações não salvas: o rascunho só recebe o que foi salvo. */
  dirty: boolean
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [creating, setCreating] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const listings = useQuery({
    queryKey: listingKeys.byProduct(productId),
    queryFn: ({ signal }) => listingsApi.list({ scope: 'all', productId, pageSize: 100 }, signal),
  })

  async function create() {
    setCreating(true)
    try {
      const listing = await listingsApi.create(productId)
      queryClient.setQueryData(listingKeys.detail(listing.id), listing)
      void queryClient.invalidateQueries({ queryKey: listingKeys.byProduct(productId) })
      navigate(`/anuncios/${listing.id}`)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível criar o rascunho.')
    } finally {
      setCreating(false)
    }
  }

  async function syncDrafts() {
    setSyncing(true)
    try {
      const result = await listingsApi.syncFromProduct(productId)
      for (const l of outdated)
        void queryClient.invalidateQueries({ queryKey: listingKeys.detail(l.id) })
      await queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
      toast.success(
        result.updated === 1 ? 'Rascunho atualizado' : `${result.updated} rascunhos atualizados`,
      )
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível atualizar o rascunho.')
    } finally {
      setSyncing(false)
    }
  }

  const drafts = listings.data?.items ?? []
  const outdated = drafts.filter((l) => l.productChanges.length > 0)
  // Os rascunhos costumam ter as mesmas alterações: mostra cada uma uma vez.
  const changes = [...new Set(outdated.flatMap((l) => l.productChanges.map((c) => c.message)))]
  const createButton = (primary: boolean) => (
    <Button
      type="button"
      variant={primary ? 'default' : 'outline'}
      onClick={create}
      disabled={creating || archived || listings.isPending}
    >
      {creating ? <LoaderCircle className="animate-spin" /> : <Plus />}
      {primary ? 'Criar rascunho no ML' : 'Criar outro rascunho'}
    </Button>
  )

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <CardTitle>Anúncios</CardTitle>
          <CardDescription>
            Anúncios deste produto nos canais de venda. Um produto pode ter vários (ex.: Clássico e
            Premium).
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          {drafts.length === 0 ? (
            createButton(true)
          ) : (
            <>
              {createButton(false)}
              {drafts.length === 1 && (
                <Button asChild>
                  <Link to={`/anuncios/${drafts[0].id}`}>
                    Ver rascunho
                    <ArrowRight />
                  </Link>
                </Button>
              )}
            </>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {outdated.length > 0 && (
          <Alert variant="info">
            <RefreshCw />
            <AlertTitle>
              {drafts.length === 1
                ? 'O produto mudou depois do rascunho'
                : outdated.length === 1
                  ? '1 rascunho não tem as últimas alterações do produto'
                  : `${outdated.length} rascunhos não têm as últimas alterações do produto`}
            </AlertTitle>
            <AlertDescription className="space-y-3">
              <ul className="list-disc space-y-0.5 pl-5">
                {changes.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
              <p>
                Atualizar leva essas alterações ao rascunho. O que foi alterado só no anúncio (ex.:
                um preço diferente para o Mercado Livre) é mantido.
              </p>
              <Button
                type="button"
                size="sm"
                onClick={syncDrafts}
                disabled={syncing || dirty || archived}
                title={
                  dirty
                    ? 'Salve as alterações do produto antes de atualizar o rascunho'
                    : archived
                      ? 'Reative o produto antes de atualizar o rascunho'
                      : undefined
                }
              >
                {syncing ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
                {outdated.length === 1 ? 'Atualizar rascunho' : 'Atualizar rascunhos'}
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {listings.isPending ? (
          <div className="space-y-2" aria-label="Carregando anúncios">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : listings.isError ? (
          <p className="text-sm text-destructive">Não foi possível carregar os anúncios.</p>
        ) : listings.data.items.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Megaphone className="size-4" />
            Nenhum anúncio ainda.
          </p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {listings.data.items.map((l) => (
              <li key={l.id}>
                <Link
                  to={`/anuncios/${l.id}`}
                  className="flex items-center gap-3 px-3 py-2.5 hover:bg-accent"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{l.title}</span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                      <ChannelBadge channel="mercadolivre" />
                      <ListingStatusBadge status={l.status} />
                      <span className="truncate">
                        {l.listingTypeName}
                        {l.categoryName && ` · ${l.categoryName}`}
                      </span>
                    </span>
                  </span>
                  {l.productChanges.length > 0 && <Badge variant="outline">Desatualizado</Badge>}
                  <span className="text-sm whitespace-nowrap">{listingPriceLabel(l)}</span>
                  <ReadinessBadge
                    ready={l.readiness?.ready ?? l.ready}
                    count={l.readiness?.blockers.length ?? l.blockerCount}
                  />
                  <ChevronRight className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
