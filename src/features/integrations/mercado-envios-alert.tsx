import { CircleAlert } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import type { MeliAccount } from './integrations-api'

/**
 * Conta sem Mercado Envios: o ML aceita o anúncio, mas troca o envio para
 * "não especificado" e as vendas chegam sem envio. A plataforma não publica.
 */
export function MercadoEnviosAlert({
  account,
}: {
  account: Pick<MeliAccount, 'nickname' | 'mercadoEnvios'> | undefined
}) {
  if (account?.mercadoEnvios !== false) return null
  return (
    <Alert variant="warning">
      <CircleAlert />
      <AlertTitle>{account.nickname} está sem Mercado Envios</AlertTitle>
      <AlertDescription>
        Os anúncios dessa conta ficariam sem envio pelo Mercado Livre e as vendas chegariam sem
        etiqueta. Ative o Mercado Envios nas preferências de venda da conta, no site do Mercado
        Livre. A plataforma confere de novo ao publicar.
      </AlertDescription>
    </Alert>
  )
}
