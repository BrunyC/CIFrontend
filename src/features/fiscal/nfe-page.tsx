import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CircleCheck, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiError } from '@/lib/api'
import { catalogApi } from '@/features/catalog/catalog-api'
import { catalogKeys } from '@/features/catalog/use-catalog'
import { STATUS_LABELS } from '@/features/orders/order-status'
import { dateTime } from '@/lib/dates'
import { CertificateCard } from './certificate-card'
import { FiscalExportTab } from './fiscal-export-tab'
import { CERTIFICATE_PATH, nfeApi, NUMBERING_PATH, type NfeCancelPendingOrder } from './nfe-api'
import { NfeIssueList } from './nfe-issue-list'
import { NumbersTab } from './nfe-numbers-tab'
import { NfeSettingsForm } from './nfe-settings-form'
import { PurchaseReturnsTab } from './purchase-returns-tab'
import { RetentionHoldsTab } from './retention-holds-tab'

/** Quantos produtos pendentes a tela lista (o total aparece no título). */
const PRODUCTS_SHOWN = 50

const PENDING_PRODUCTS = { fiscal: 'pending', sort: 'name', pageSize: PRODUCTS_SHOWN } as const

/**
 * Abas da tela (na URL: ?aba=padroes, ?aba=numeracao, ?aba=devolucao-compra,
 * ?aba=certificado, ?aba=exportar ou ?aba=bloqueios abre direto).
 */
type Tab =
  | 'pendencias'
  | 'padroes'
  | 'numeracao'
  | 'devolucao-compra'
  | 'certificado'
  | 'exportar'
  | 'bloqueios'

const TABS: Tab[] = [
  'pendencias',
  'padroes',
  'numeracao',
  'devolucao-compra',
  'certificado',
  'exportar',
  'bloqueios',
]

/** Tudo sobre a nota fiscal: o que falta para emitir e os padrões da nota. */
export function NfePage() {
  const [params, setParams] = useSearchParams()
  const asked = params.get('aba') as Tab | null
  const tab: Tab = asked && TABS.includes(asked) ? asked : 'pendencias'

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Nota fiscal"
        description="O que falta para emitir, os padrões da nota, a numeração, a devolução de compra, o certificado digital, os XML para o contador e os bloqueios de exclusão."
      />
      <Tabs
        value={tab}
        onValueChange={(v) => setParams(v === 'pendencias' ? {} : { aba: v }, { replace: true })}
      >
        {/* No celular as abas não cabem: a linha rola de lado, sem alargar a página. */}
        <TabsList className="max-w-full justify-start overflow-x-auto">
          <TabsTrigger value="pendencias">Pendências</TabsTrigger>
          <TabsTrigger value="padroes">Padrões da nota</TabsTrigger>
          <TabsTrigger value="numeracao">Numeração</TabsTrigger>
          <TabsTrigger value="devolucao-compra">Devolução de compra</TabsTrigger>
          <TabsTrigger value="certificado">Certificado</TabsTrigger>
          <TabsTrigger value="exportar">Exportar XML</TabsTrigger>
          <TabsTrigger value="bloqueios">Bloqueios</TabsTrigger>
        </TabsList>
        <TabsContent value="pendencias" className="mt-4">
          <PendingTab />
        </TabsContent>
        <TabsContent value="padroes" className="mt-4">
          <NfeSettingsForm />
        </TabsContent>
        <TabsContent value="numeracao" className="mt-4">
          <NumbersTab />
        </TabsContent>
        <TabsContent value="devolucao-compra" className="mt-4">
          <PurchaseReturnsTab />
        </TabsContent>
        <TabsContent value="certificado" className="mt-4">
          <CertificateCard />
        </TabsContent>
        <TabsContent value="exportar" className="mt-4">
          <FiscalExportTab />
        </TabsContent>
        <TabsContent value="bloqueios" className="mt-4">
          <RetentionHoldsTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}

/**
 * O que falta para emitir NF-e: dados da empresa, produtos sem NCM ou
 * origem e pedidos pagos (ainda não enviados) com cliente incompleto.
 */
function PendingTab() {
  const pending = useQuery({
    queryKey: ['nfe-pending'],
    queryFn: ({ signal }) => nfeApi.pending(signal),
  })
  // Chave das listas do catálogo: salvar, arquivar ou importar produto já a atualiza.
  const products = useQuery({
    queryKey: catalogKeys.list(PENDING_PRODUCTS),
    queryFn: ({ signal }) => catalogApi.list(PENDING_PRODUCTS, signal),
  })

  return (
    <div className="space-y-6">
      {!!pending.data?.cancelPending.length && (
        <Section
          title="Pedidos cancelados com nota ativa"
          description="A venda foi cancelada, mas a NF-e continua autorizada. Cancele a nota no pedido (até 24 h depois da autorização)."
          query={pending}
          count={pending.data.cancelPending.length}
          done=""
        >
          <ul className="divide-y">
            {pending.data.cancelPending.map((o) => (
              <li key={o.id}>
                <Link
                  to={`/pedidos/${o.id}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm hover:bg-muted/50"
                >
                  <span className="font-medium">Pedido #{o.number}</span>
                  <span className="text-muted-foreground">{o.customerName}</span>
                  {o.invoiceNumber !== null && (
                    <Badge variant="outline">NF-e nº {o.invoiceNumber}</Badge>
                  )}
                  <span className="ml-auto text-muted-foreground">{cancelPendingHint(o)}</span>
                  <ArrowRight className="size-3 text-primary" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {!!pending.data?.unusedNumbers && (
        <Alert>
          <TriangleAlert />
          <AlertDescription>
            <p>
              {pending.data.unusedNumbers === 1
                ? '1 número de NF-e foi reservado e não virou nota.'
                : `${pending.data.unusedNumbers} números de NF-e foram reservados e não viraram nota.`}{' '}
              Inutilize na SEFAZ.
            </p>
            <GoTo to={NUMBERING_PATH}>Ver a numeração</GoTo>
          </AlertDescription>
        </Alert>
      )}

      {!!pending.data?.returnPending.length && (
        <Section
          title="Pedidos devolvidos sem nota de devolução"
          description="A mercadoria voltou, mas a NF-e de venda continua valendo. Emita a nota de devolução no pedido."
          query={pending}
          count={pending.data.returnPending.length}
          done=""
        >
          <ul className="divide-y">
            {pending.data.returnPending.map((o) => (
              <li key={o.id}>
                <Link
                  to={`/pedidos/${o.id}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm hover:bg-muted/50"
                >
                  <span className="font-medium">Pedido #{o.number}</span>
                  <span className="text-muted-foreground">{o.customerName}</span>
                  {o.invoiceNumber !== null && (
                    <Badge variant="outline">NF-e nº {o.invoiceNumber}</Badge>
                  )}
                  <span className="ml-auto text-muted-foreground">
                    {o.returnStatus === 'processing'
                      ? 'Emitindo a devolução…'
                      : o.returnStatus === 'rejected'
                        ? 'Devolução rejeitada'
                        : 'Emitir nota de devolução'}
                  </span>
                  <ArrowRight className="size-3 text-primary" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section
        title="Empresa"
        description="Dados do emitente e certificado digital, usados em toda nota."
        query={pending}
        count={pending.data && pending.data.company.length + pending.data.companyWarnings.length}
        action={
          <div className="flex flex-wrap gap-x-4 gap-y-1 sm:justify-end">
            <GoTo to="/empresa">Dados da empresa</GoTo>
            <GoTo to={CERTIFICATE_PATH}>Certificado</GoTo>
          </div>
        }
        done="Dados da empresa completos e certificado em dia."
      >
        {pending.data && (
          <NfeIssueList issues={[...pending.data.company, ...pending.data.companyWarnings]} />
        )}
      </Section>

      <Section
        title="Produtos com dados fiscais incompletos"
        description="Falta NCM, origem, CFOP ou CSOSN: sem eles o produto não sai na nota. Só produtos ativos."
        query={products}
        count={products.data?.total}
        done="Todos os produtos ativos têm NCM, origem, CFOP e CSOSN."
      >
        {products.data && (
          <ul className="divide-y">
            {products.data.items.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/produtos/${p.id}?corrigir=fiscal`}
                  className="flex items-center gap-3 py-2 text-sm hover:bg-muted/50"
                >
                  <ProductThumbnail url={p.imageUrl} alt={p.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    {p.skus[0] && (
                      <span className="block truncate font-mono text-xs text-muted-foreground">
                        {p.skus.join(', ')}
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-0.5 text-primary">
                    Corrigir
                    <ArrowRight className="size-3" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
            {products.data.total > products.data.items.length && (
              <li className="pt-3 text-sm text-muted-foreground">
                Mostrando {products.data.items.length} de {products.data.total}. Corrija estes e a
                lista anda.
              </li>
            )}
          </ul>
        )}
      </Section>

      <Section
        title="Pedidos pagos aguardando nota"
        description="Pedidos pagos ou prontos para envio com algo a corrigir no cliente ou nos itens."
        query={pending}
        count={pending.data?.orders.length}
        done="Nenhum pedido pago com pendência."
      >
        {pending.data && (
          <ul className="divide-y">
            {pending.data.orders.map((o) => (
              <li key={o.id} className="space-y-2 py-3">
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <Link to={`/pedidos/${o.id}`} className="font-medium hover:underline">
                    Pedido #{o.number}
                  </Link>
                  <span className="text-muted-foreground">{o.customerName}</span>
                  <Badge variant="outline">{STATUS_LABELS[o.status]}</Badge>
                </p>
                <NfeIssueList issues={o.issues} orderLink={`/pedidos/${o.id}`} />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}

/** Situação do cancelamento na lista (prazo, andamento ou devolução). */
function cancelPendingHint(o: NfeCancelPendingOrder, now = new Date()): string {
  if (o.cancellation === 'processing') return 'Cancelando…'
  const deadline = o.cancelDeadline ? new Date(o.cancelDeadline) : null
  if (!deadline || deadline.getTime() < now.getTime()) {
    return 'Prazo encerrado: emitir nota de devolução'
  }
  const refused = o.cancellation === 'refused' ? 'Cancelamento recusado · ' : ''
  return `${refused}Cancelar até ${dateTime.format(deadline)}`
}

function Section({
  title,
  description,
  query,
  count,
  action,
  done,
  children,
}: {
  title: string
  description: string
  query: { isError: boolean; error: unknown; data?: unknown }
  count: number | undefined
  action?: ReactNode
  /** Mensagem quando não há pendência. */
  done: string
  children: ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {title}
          {!!count && <Badge variant="secondary">{count}</Badge>}
        </CardTitle>
        <CardDescription className="col-start-1">{description}</CardDescription>
        {/* No celular a ação vai para baixo da descrição, sem espremer o texto. */}
        {action && (
          <CardAction className="max-sm:col-span-2 max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-3 max-sm:justify-self-start">
            {action}
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {query.isError ? (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>
              {query.error instanceof ApiError
                ? query.error.message
                : 'Não foi possível carregar as pendências.'}
            </AlertDescription>
          </Alert>
        ) : count === undefined ? (
          <Skeleton className="h-16 w-full" />
        ) : count === 0 ? (
          <p className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
            <CircleCheck className="size-4" aria-hidden />
            {done}
          </p>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  )
}

function GoTo({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
      {children}
      <ArrowRight className="size-3" aria-hidden />
    </Link>
  )
}
