import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronRight, LoaderCircle, Megaphone, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ApiError } from '@/lib/api'
import { formatMoney } from '@/lib/money'
import { listingKeys, listingsApi } from './listings-api'

/** Card "Anúncios" no cadastro do produto: lista e cria anúncios do Mercado Livre. */
export function ProductListingsCard({ productId, archived }: { productId: string; archived: boolean }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [creating, setCreating] = useState(false)
  const listings = useQuery({
    queryKey: listingKeys.byProduct(productId),
    queryFn: ({ signal }) => listingsApi.list(productId, signal),
  })

  async function create() {
    setCreating(true)
    try {
      const listing = await listingsApi.create(productId)
      queryClient.setQueryData(listingKeys.detail(listing.id), listing)
      void queryClient.invalidateQueries({ queryKey: listingKeys.byProduct(productId) })
      navigate(`/anuncios/${listing.id}`)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível criar o anúncio.')
    } finally {
      setCreating(false)
    }
  }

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
        <Button type="button" onClick={create} disabled={creating || archived}>
          {creating ? <LoaderCircle className="animate-spin" /> : <Plus />}
          Anunciar no Mercado Livre
        </Button>
      </CardHeader>
      <CardContent>
        {listings.isPending ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : listings.isError ? (
          <p className="text-sm text-destructive">Não foi possível carregar os anúncios.</p>
        ) : listings.data.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Megaphone className="size-4" />
            Nenhum anúncio ainda.
          </p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {listings.data.map((l) => (
              <li key={l.id}>
                <Link
                  to={`/anuncios/${l.id}`}
                  className="flex items-center gap-3 px-3 py-2.5 hover:bg-accent"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{l.title}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      Mercado Livre · {l.listingTypeName}
                      {l.categoryName && ` · ${l.categoryName}`}
                    </span>
                  </span>
                  <span className="text-sm whitespace-nowrap">{formatMoney(l.price)}</span>
                  <Badge variant="outline">Rascunho</Badge>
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
