import { Link } from 'react-router'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { useCan } from '@/features/auth/permissions'
import { useMeliAccounts, useNuvemshopStores } from '@/features/integrations/use-integrations'
import { toggleNuvemshopStore, type SalesChannelsSelection } from './sales-channels'

/**
 * Cartão "Canais de venda" do cadastro de produto novo: o vendedor marca as
 * lojas integradas e, ao cadastrar, o produto já é publicado nelas.
 */
export function SalesChannelsPicker({
  value,
  onChange,
  disabled,
}: {
  value: SalesChannelsSelection
  onChange: (value: SalesChannelsSelection) => void
  disabled?: boolean
}) {
  const canPublish = useCan('listings.publish')
  const meli = useMeliAccounts()
  const nuvemshop = useNuvemshopStores()
  const meliActive = (meli.data ?? []).some((a) => a.status === 'active')
  const stores = (nuvemshop.data ?? []).filter((s) => s.status === 'active')
  const loading = meli.isPending || nuvemshop.isPending

  if (!canPublish) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Canais de venda</CardTitle>
        <CardDescription>
          Marque onde o produto deve ser anunciado assim que for cadastrado.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-12 w-full" />
        ) : !meliActive && stores.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma loja conectada. Conecte o Mercado Livre ou a Nuvemshop em{' '}
            <Link to="/integracoes" className="underline underline-offset-4">
              Integrações
            </Link>{' '}
            para anunciar direto do cadastro.
          </p>
        ) : (
          <ul className="space-y-3">
            {stores.map((store) => (
              <ChannelOption
                key={store.storeId}
                id={`canal-nuvemshop-${store.storeId}`}
                title={`Nuvemshop: ${store.name}`}
                hint="Publica o produto na loja, com fotos, variações e estoque."
                checked={value.nuvemshopStoreIds.includes(store.storeId)}
                onChange={(checked) =>
                  onChange(toggleNuvemshopStore(value, store.storeId, checked))
                }
                disabled={disabled}
              />
            ))}
            {meliActive && (
              <ChannelOption
                id="canal-mercadolivre"
                title="Mercado Livre"
                hint="Cria o rascunho do anúncio e abre ele para você escolher categoria e tipo de anúncio antes de publicar."
                checked={value.meli}
                onChange={(checked) => onChange({ ...value, meli: checked })}
                disabled={disabled}
              />
            )}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function ChannelOption({
  id,
  title,
  hint,
  checked,
  onChange,
  disabled,
}: {
  id: string
  title: string
  hint: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <li className="flex items-start gap-3">
      <Checkbox
        id={id}
        className="mt-0.5"
        checked={checked}
        onCheckedChange={(c) => onChange(c === true)}
        disabled={disabled}
      />
      <label htmlFor={id} className="min-w-0 flex-1 text-sm">
        <span className="block font-medium">{title}</span>
        <span className="block text-muted-foreground">{hint}</span>
      </label>
    </li>
  )
}
