import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, Download, LoaderCircle, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useCan } from '@/features/auth/permissions'
import { downloadText } from '@/features/finance/finance'
import { CHANNEL_LABELS } from '@/features/orders/order-status'
import { ApiError } from '@/lib/api'
import { dateTime } from '@/lib/dates'
import { exportFilename, privacyApi, privacyKeys, type PrivacyRequest } from './privacy-api'

/**
 * Privacidade dos compradores (LGPD): pedidos feitos no canal para apagar os
 * dados (a plataforma apaga sozinha e registra aqui) ou para receber o que a
 * loja guarda (o vendedor baixa o arquivo e entrega ao comprador).
 */
export function PrivacyPage() {
  const canEdit = useCan('company.edit')
  const query = useQuery({
    queryKey: privacyKeys.all,
    queryFn: ({ signal }) => privacyApi.list(signal),
    enabled: canEdit,
  })

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Privacidade dos compradores"
        description="Pedidos dos compradores, pela LGPD, para apagar os dados ou receber o que a loja guarda deles."
      />

      <Card>
        <CardHeader>
          <CardTitle>Como funciona</CardTitle>
          <CardDescription className="space-y-2">
            <span className="block">
              <strong>Apagar os dados:</strong> a plataforma apaga sozinha. Pedidos com nota fiscal
              mantêm nome, CPF/CNPJ e endereço, que a lei fiscal exige guardar por 5 anos. Compras
              concluídas sem nota mantêm nome, CPF/CNPJ e endereço de entrega, para trocas e
              disputas. Nos dois casos saem e-mail e telefone, e só o dono e os administradores veem
              o que ficou, que sai sozinho quando o prazo de 5 anos termina. Pedidos não concluídos
              ficam sem nenhum dado do comprador.
            </span>
            <span className="block">
              <strong>No Bling:</strong> se os pedidos vão ao Bling, os dados desse comprador lá
              também são alterados, pela mesma regra: o contato perde e-mail e telefones e, quando
              nenhum pedido guarda os dados, também nome, CPF/CNPJ e endereço, e a etiqueta de
              entrega do pedido de venda fica em branco. O resultado aparece no cartão do Bling, em
              Integrações.
            </span>
            <span className="block">
              <strong>Receber os dados:</strong> baixe o arquivo, envie ao comprador (pelo e-mail
              informado) e marque como entregue.
            </span>
          </CardDescription>
        </CardHeader>
      </Card>

      {!canEdit ? (
        <Alert>
          <ShieldCheck />
          <AlertDescription>
            Só quem pode alterar os dados da empresa atende os pedidos de privacidade.
          </AlertDescription>
        </Alert>
      ) : query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar os pedidos de privacidade.'}
          </AlertDescription>
        </Alert>
      ) : !query.data ? (
        <Skeleton className="h-40 w-full" />
      ) : query.data.items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <ShieldCheck className="size-8 text-muted-foreground" aria-hidden />
            <p className="font-medium">Nenhum pedido de privacidade</p>
            <p className="text-sm text-muted-foreground">
              Quando um comprador pedir na loja, o pedido aparece aqui.
            </p>
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {query.data.items.map((request) => (
            <RequestCard key={request.id} request={request} />
          ))}
        </ul>
      )}
    </div>
  )
}

function RequestCard({ request }: { request: PrivacyRequest }) {
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState<'export' | 'done' | null>(null)
  const access = request.kind === 'access'
  const pending = request.status === 'pending'
  const who =
    request.buyer.email ?? (request.buyer.externalId && `Cliente ${request.buyer.externalId}`)

  async function download() {
    setBusy('export')
    try {
      const data = await privacyApi.export(request.id)
      downloadText({
        filename: exportFilename(request),
        contentType: 'application/json',
        content: JSON.stringify(data, null, 2),
      })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível baixar os dados.')
    } finally {
      setBusy(null)
    }
  }

  async function markDone() {
    setBusy('done')
    try {
      await privacyApi.markDone(request.id)
      toast.success('Pedido marcado como entregue')
      await queryClient.invalidateQueries({ queryKey: privacyKeys.all })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível marcar como entregue.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <li>
      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">
                  {access ? 'Pedido dos dados' : 'Dados apagados'}
                </span>
                {access &&
                  (pending ? (
                    <Badge variant="destructive">A entregar</Badge>
                  ) : (
                    <Badge variant="outline">
                      <CircleCheck />
                      Entregue
                    </Badge>
                  ))}
                <Badge variant="secondary">{CHANNEL_LABELS[request.channel]}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Recebido em {dateTime.format(new Date(request.createdAt))}
                {who && <> · {who}</>}
                {access && request.buyer.document && <> · CPF/CNPJ {request.buyer.document}</>}
              </p>
              {request.erased && (
                <p className="text-sm text-muted-foreground">{erasedSummary(request.erased)}</p>
              )}
              {request.orders.length > 0 && (
                <p className="text-sm">
                  Pedidos:{' '}
                  {request.orders.map((o, i) => (
                    <span key={o.id}>
                      {i > 0 && ', '}
                      <Link to={`/pedidos/${o.id}`} className="underline underline-offset-4">
                        #{o.number}
                      </Link>
                    </span>
                  ))}
                </p>
              )}
              {access && request.orders.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Nenhum pedido deste comprador na plataforma: o arquivo vai sem pedidos.
                </p>
              )}
            </div>
            {access && (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void download()}
                  disabled={busy !== null}
                >
                  {busy === 'export' ? <LoaderCircle className="animate-spin" /> : <Download />}
                  Baixar dados
                </Button>
                {pending && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void markDone()}
                    disabled={busy !== null}
                  >
                    {busy === 'done' ? <LoaderCircle className="animate-spin" /> : <CircleCheck />}
                    Marcar como entregue
                  </Button>
                )}
              </div>
            )}
          </div>
          {access && pending && (
            <Alert variant="warning">
              <TriangleAlert />
              <AlertTitle>Entregue os dados ao comprador</AlertTitle>
              <AlertDescription>
                Baixe o arquivo e envie ao comprador
                {request.buyer.email ? ` (${request.buyer.email})` : ''}. A LGPD dá até 15 dias para
                responder.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </li>
  )
}

/** Resumo do que a exclusão fez nos pedidos do comprador. */
function erasedSummary(erased: NonNullable<PrivacyRequest['erased']>): string {
  if (erased.orders === 0) return 'Nenhum pedido deste comprador na plataforma.'
  const changed = erased.orders === 1 ? '1 pedido alterado' : `${erased.orders} pedidos alterados`
  const kept = [
    erased.fiscalKept > 0 &&
      `${erased.fiscalKept} com nota fiscal mantêm nome, CPF/CNPJ e endereço`,
    (erased.purchaseKept ?? 0) > 0 &&
      `${erased.purchaseKept} com compra concluída mantêm nome, CPF/CNPJ e endereço de entrega`,
  ].filter(Boolean)
  return kept.length ? `${changed} (${kept.join('; ')}).` : `${changed}.`
}
