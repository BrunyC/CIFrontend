import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ExternalLink,
  Eye,
  EyeOff,
  LoaderCircle,
  Store,
  Trash2,
  TriangleAlert,
  Upload,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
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
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useCan } from '@/features/auth/permissions'
import { ApiError } from '@/lib/api'
import { dateTime } from '@/lib/dates'
import {
  nuvemshopApi,
  nuvemshopKeys,
  publicationStatus,
  type NuvemshopPublicationStatus,
  type NuvemshopStorePublication,
} from './nuvemshop-api'

const STATUS: Record<
  NuvemshopPublicationStatus,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
  not_published: { label: 'Não publicado', variant: 'outline' },
  publishing: { label: 'Publicando', variant: 'secondary' },
  error: { label: 'Erro', variant: 'destructive' },
  outdated: { label: 'Desatualizado', variant: 'secondary' },
  published: { label: 'Publicado', variant: 'default' },
}

/**
 * Card "Nuvemshop" no cadastro do produto: publica o produto em cada loja
 * conectada e mostra a situação dele lá. Publicar de novo leva o que mudou no
 * cadastro (nome, preços, fotos, variações); o estoque vai sozinho.
 */
export function NuvemshopProductCard({
  productId,
  archived,
  dirty,
}: {
  productId: string
  archived: boolean
  /** Alterações não salvas não vão para a loja. */
  dirty: boolean
}) {
  const publication = useQuery({
    queryKey: nuvemshopKeys.product(productId),
    queryFn: ({ signal }) => nuvemshopApi.product(productId, signal),
    // Acompanha uma publicação iniciada em outra aba.
    refetchInterval: (query) =>
      query.state.data?.stores.some((s) => s.listing?.publishing) ? 3000 : false,
  })

  // Sem lojas conectadas nem publicações: só um convite discreto.
  if (publication.data && publication.data.stores.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Nuvemshop</CardTitle>
          <CardDescription>
            Conecte sua loja da Nuvemshop em{' '}
            <Link to="/integracoes" className="underline underline-offset-4">
              Integrações
            </Link>{' '}
            para publicar este produto nela.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nuvemshop</CardTitle>
        <CardDescription>
          Publicar leva nome, descrição, preços, fotos e variações à loja. Depois disso, o estoque é
          enviado sozinho a cada mudança.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {publication.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : publication.isError ? (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertTitle>Não foi possível carregar a situação na Nuvemshop</AlertTitle>
            <AlertDescription>
              {publication.error instanceof ApiError
                ? publication.error.message
                : 'Tente de novo em instantes.'}
            </AlertDescription>
          </Alert>
        ) : (
          <>
            {publication.data.blockers.length > 0 && !archived && (
              <Alert variant="warning">
                <TriangleAlert />
                <AlertTitle>Antes de publicar</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc space-y-0.5 pl-5">
                    {publication.data.blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
            <ul className="divide-y">
              {publication.data.stores.map((store) => (
                <StoreRow
                  key={store.storeId}
                  productId={productId}
                  store={store}
                  blocked={publication.data.blockers.length > 0}
                  archived={archived}
                  dirty={dirty}
                />
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  )
}

function StoreRow({
  productId,
  store,
  blocked,
  archived,
  dirty,
}: {
  productId: string
  store: NuvemshopStorePublication
  blocked: boolean
  archived: boolean
  dirty: boolean
}) {
  const queryClient = useQueryClient()
  const canPublish = useCan('listings.publish')
  const canClose = useCan('listings.close')
  const [busy, setBusy] = useState<'publish' | 'remove' | 'visibility' | null>(null)
  const [confirming, setConfirming] = useState(false)
  /** Primeira publicação: criar oculto na loja. */
  const [hidden, setHidden] = useState(false)
  const { listing } = store
  const status = publicationStatus(listing)
  const published = listing?.nuvemshopProductId != null
  const stockErrors = (listing?.variants ?? []).filter((v) => v.stockError)

  async function publish() {
    setBusy('publish')
    try {
      // Atualizar não mexe na visibilidade (o lojista pode ter mudado na loja).
      const view = await nuvemshopApi.publish(
        productId,
        store.storeId,
        published ? {} : { visible: !hidden },
      )
      queryClient.setQueryData(nuvemshopKeys.product(productId), view)
      toast.success(
        published
          ? 'Produto atualizado na loja'
          : hidden
            ? 'Produto publicado oculto na loja'
            : 'Produto publicado na loja',
      )
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível publicar na loja.')
      void queryClient.invalidateQueries({ queryKey: nuvemshopKeys.product(productId) })
    } finally {
      setBusy(null)
    }
  }

  async function setVisibility(visible: boolean) {
    setBusy('visibility')
    try {
      const view = await nuvemshopApi.setVisibility(productId, store.storeId, visible)
      queryClient.setQueryData(nuvemshopKeys.product(productId), view)
      toast.success(visible ? 'Produto visível na loja' : 'Produto oculto na loja')
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Não foi possível mudar a visibilidade na loja.',
      )
      void queryClient.invalidateQueries({ queryKey: nuvemshopKeys.product(productId) })
    } finally {
      setBusy(null)
    }
  }

  async function remove() {
    setBusy('remove')
    try {
      await nuvemshopApi.remove(productId, store.storeId)
      setConfirming(false)
      toast.success('Produto removido da loja')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível remover da loja.')
    } finally {
      setBusy(null)
      void queryClient.invalidateQueries({ queryKey: nuvemshopKeys.product(productId) })
    }
  }

  const publishBlockedReason = !store.connected
    ? 'Reconecte a loja em Integrações para publicar'
    : !canPublish
      ? 'Você não tem permissão para publicar anúncios'
      : archived
        ? 'Produto arquivado não pode ser publicado'
        : dirty
          ? 'Salve as alterações do produto antes de publicar'
          : blocked
            ? 'Resolva as pendências antes de publicar'
            : undefined

  return (
    <li className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Store className="size-4 text-muted-foreground" aria-hidden />
            <span className="font-medium">{store.storeName}</span>
            <Badge variant={STATUS[status].variant}>{STATUS[status].label}</Badge>
            {published && listing?.visible === false && (
              <Badge variant="outline">
                <EyeOff />
                Oculto na loja
              </Badge>
            )}
            {!store.connected && <Badge variant="outline">Loja desconectada</Badge>}
          </div>
          {listing?.syncedAt && (
            <p className="text-sm text-muted-foreground">
              Enviado em {dateTime.format(new Date(listing.syncedAt))}
            </p>
          )}
          {published && listing?.visible === false && (
            <p className="text-sm text-muted-foreground">
              A página existe na loja, mas não aparece para os compradores.
            </p>
          )}
          {status === 'outdated' && (
            <p className="text-sm text-muted-foreground">
              O produto mudou depois da última publicação: atualize para levar as mudanças à loja.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {listing?.url && (
            <Button asChild variant="outline" size="sm">
              <a href={listing.url} target="_blank" rel="noreferrer">
                Ver na loja
                <ExternalLink />
              </a>
            </Button>
          )}
          {published && canPublish && store.connected && listing && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void setVisibility(!listing.visible)}
              disabled={busy !== null || listing.publishing}
            >
              {busy === 'visibility' ? (
                <LoaderCircle className="animate-spin" />
              ) : listing.visible ? (
                <EyeOff />
              ) : (
                <Eye />
              )}
              {listing.visible ? 'Ocultar' : 'Mostrar na loja'}
            </Button>
          )}
          {published && canClose && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirming(true)}
              disabled={busy !== null || !!listing?.publishing}
            >
              <Trash2 />
              Remover
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={publish}
            disabled={busy !== null || !!listing?.publishing || !!publishBlockedReason}
            title={publishBlockedReason}
          >
            {busy === 'publish' || listing?.publishing ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <Upload />
            )}
            {published ? 'Atualizar na loja' : hidden ? 'Publicar oculto' : 'Publicar'}
          </Button>
        </div>
      </div>
      {!published && !publishBlockedReason && (
        <div className="flex items-center gap-2">
          <Checkbox
            id={`oculto-${store.storeId}`}
            checked={hidden}
            onCheckedChange={(c) => setHidden(c === true)}
            disabled={busy !== null || !!listing?.publishing}
          />
          <Label htmlFor={`oculto-${store.storeId}`} className="font-normal text-muted-foreground">
            Publicar oculto (a página é criada, mas só aparece na loja quando você mostrar)
          </Label>
        </div>
      )}

      {listing?.error && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>A última publicação falhou</AlertTitle>
          <AlertDescription>{listing.error.message}</AlertDescription>
        </Alert>
      )}
      {stockErrors.length > 0 && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>A loja recusou o estoque</AlertTitle>
          <AlertDescription>
            <ul className="list-disc space-y-0.5 pl-5">
              {stockErrors.map((v) => (
                <li key={v.sku}>
                  {v.sku}: {v.stockError}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <AlertDialog open={confirming} onOpenChange={(open) => !busy && setConfirming(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover da loja {store.storeName}?</AlertDialogTitle>
            <AlertDialogDescription>
              O produto é apagado da Nuvemshop, com fotos e variações. O cadastro na plataforma
              continua e você pode publicar de novo quando quiser.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy !== null}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy !== null}
              onClick={(e) => {
                e.preventDefault()
                void remove()
              }}
            >
              {busy === 'remove' && <LoaderCircle className="animate-spin" />}
              Remover da loja
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  )
}
