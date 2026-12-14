import { useQueryClient } from '@tanstack/react-query'
import { useCan } from '@/features/auth/permissions'
import { CircleAlert, CircleOff, LoaderCircle, Rocket } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MercadoEnviosAlert } from '@/features/integrations/mercado-envios-alert'
import { useMeliAccounts } from '@/features/integrations/use-integrations'
import { listingKeys, listingsApi, type ListingView } from './listings-api'
import { itemCountLabel, publishFailureOf, type PublishFailure } from './publication'

/**
 * Botão "Publicar" com confirmação. Mostra em qual conta e quantos anúncios
 * serão criados no ML (um por variação), e os motivos se o ML recusar.
 */
export function PublishButton({
  listing,
  disabled,
  disabledReason,
  label = 'Publicar no Mercado Livre',
}: {
  listing: ListingView
  disabled?: boolean
  disabledReason?: string
  label?: string
}) {
  const queryClient = useQueryClient()
  const accounts = useMeliAccounts()
  const allowed = useCan('listings.publish')
  const [open, setOpen] = useState(false)
  const [chosen, setChosen] = useState<string>('')
  const [publishing, setPublishing] = useState(false)
  const [failure, setFailure] = useState<PublishFailure | null>(null)

  const active = accounts.data?.filter((a) => a.status === 'active') ?? []
  // Publicação interrompida continua na mesma conta.
  const fixed = listing.mlUserId
  const account = fixed
    ? active.find((a) => a.mlUserId === fixed)
    : active.length === 1
      ? active[0]
      : active.find((a) => a.mlUserId === chosen)
  const published = new Set(listing.mlItems.map((i) => i.variantId))
  const remaining =
    listing.variants.length > 0
      ? listing.variants.filter((v) => !published.has(v.id)).length
      : published.size > 0
        ? 0
        : 1

  async function publish() {
    setFailure(null)
    setPublishing(true)
    try {
      const saved = await listingsApi.publish(listing.id, fixed ? undefined : account?.mlUserId)
      queryClient.setQueryData(listingKeys.detail(listing.id), saved)
      void queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
      setOpen(false)
      if (saved.publishError) {
        toast.warning('Parte das variações foi publicada. Veja o que faltou.')
      } else {
        toast.success('Anúncio publicado no Mercado Livre')
      }
    } catch (err) {
      setFailure(publishFailureOf(err))
      // O erro fica guardado no anúncio: recarrega para a tela mostrar.
      void queryClient.invalidateQueries({ queryKey: listingKeys.detail(listing.id) })
    } finally {
      setPublishing(false)
    }
  }

  return (
    <>
      <Button
        type="button"
        onClick={() => {
          setFailure(null)
          setOpen(true)
        }}
        disabled={disabled || !allowed}
        title={
          !allowed
            ? 'Você não tem permissão para publicar. Peça ao proprietário ou a um administrador.'
            : disabled
              ? disabledReason
              : undefined
        }
      >
        <Rocket />
        {label}
      </Button>
      <Dialog open={open} onOpenChange={(o) => !publishing && setOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publicar no Mercado Livre?</DialogTitle>
            <DialogDescription>
              {remaining > 1
                ? `Serão criados ${itemCountLabel(remaining)} da mesma família, um por variação, cada um com seu preço.`
                : 'O anúncio será criado e ficará visível para os compradores.'}{' '}
              A quantidade à venda é o disponível no Estoque. Depois de publicado, o anúncio não
              pode mais ser editado por aqui.
            </DialogDescription>
          </DialogHeader>

          {accounts.isPending ? (
            <p className="text-sm text-muted-foreground">Carregando contas...</p>
          ) : active.length === 0 ? (
            <Alert variant="warning">
              <CircleAlert />
              <AlertDescription>
                Nenhuma conta do Mercado Livre conectada.{' '}
                <Link to="/integracoes" className="font-medium underline underline-offset-4">
                  Conecte em Integrações
                </Link>
                .
              </AlertDescription>
            </Alert>
          ) : fixed ? (
            <p className="text-sm">
              Conta: <span className="font-medium">{account?.nickname ?? fixed}</span>
              {!account && (
                <span className="text-destructive"> (desconectada: reconecte em Integrações)</span>
              )}
            </p>
          ) : active.length === 1 ? (
            <p className="text-sm">
              Conta: <span className="font-medium">{active[0].nickname}</span>
            </p>
          ) : (
            <Field>
              <FieldLabel htmlFor="publish-account">Conta do Mercado Livre</FieldLabel>
              <Select value={chosen} onValueChange={setChosen}>
                <SelectTrigger id="publish-account" className="w-full">
                  <SelectValue placeholder="Escolha a conta" />
                </SelectTrigger>
                <SelectContent>
                  {active.map((a) => (
                    <SelectItem key={a.mlUserId} value={a.mlUserId}>
                      {a.nickname}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}

          <MercadoEnviosAlert account={account} />
          {failure && <PublishFailureAlert failure={failure} />}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={publishing}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={publish}
              disabled={publishing || !account || account.mercadoEnvios === false}
            >
              {publishing ? <LoaderCircle className="animate-spin" /> : <Rocket />}
              {publishing ? 'Publicando...' : 'Publicar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Erro da publicação com os motivos dados pelo ML. */
export function PublishFailureAlert({
  failure,
  title,
}: {
  failure: PublishFailure
  title?: string
}) {
  return (
    <Alert variant="destructive">
      <CircleAlert />
      {title && <AlertTitle>{title}</AlertTitle>}
      <AlertDescription>
        <p>{failure.message}</p>
        {failure.causes.length > 0 && (
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {failure.causes.map((cause) => (
              <li key={cause}>{cause}</li>
            ))}
          </ul>
        )}
      </AlertDescription>
    </Alert>
  )
}

/**
 * "Remover do Mercado Livre": encerra os itens do anúncio no ML, com
 * confirmação. Mostra os motivos se o ML recusar.
 */
export function CloseListingButton({ listing }: { listing: ListingView }) {
  const queryClient = useQueryClient()
  const allowed = useCan('listings.close')
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const [failure, setFailure] = useState<PublishFailure | null>(null)

  async function close() {
    setFailure(null)
    setClosing(true)
    try {
      const saved = await listingsApi.close(listing.id)
      queryClient.setQueryData(listingKeys.detail(listing.id), saved)
      void queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
      setOpen(false)
      toast.success('Anúncio removido do Mercado Livre')
    } catch (err) {
      setFailure(publishFailureOf(err))
      void queryClient.invalidateQueries({ queryKey: listingKeys.detail(listing.id) })
    } finally {
      setClosing(false)
    }
  }

  if (!allowed) return null

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="text-destructive hover:text-destructive"
        onClick={() => {
          setFailure(null)
          setOpen(true)
        }}
      >
        <CircleOff />
        Remover do Mercado Livre
      </Button>
      <Dialog open={open} onOpenChange={(o) => !closing && setOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remover do Mercado Livre?</DialogTitle>
            <DialogDescription>
              {listing.mlItems.length > 1
                ? `Os ${listing.mlItems.length} anúncios desta família são encerrados`
                : 'O anúncio é encerrado'}{' '}
              no Mercado Livre: sai do ar e ninguém mais pode comprá-lo. Pedidos já feitos não são
              afetados. O Mercado Livre não reativa anúncio encerrado: para vender de novo, crie um
              novo rascunho.
            </DialogDescription>
          </DialogHeader>
          {failure && <PublishFailureAlert failure={failure} />}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={closing}
            >
              Cancelar
            </Button>
            <Button type="button" variant="destructive" onClick={close} disabled={closing}>
              {closing ? <LoaderCircle className="animate-spin" /> : <CircleOff />}
              {closing ? 'Removendo...' : 'Remover do Mercado Livre'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
