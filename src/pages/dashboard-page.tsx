import { useQuery } from '@tanstack/react-query'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  Info,
  Plus,
  Receipt,
  ShoppingCart,
  Tag,
  TrendingUp,
  TriangleAlert,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useCan } from '@/features/auth/permissions'
import { useAuth } from '@/features/auth/use-auth'
import { catalogApi } from '@/features/catalog/catalog-api'
import {
  attentionItems,
  dashboardApi,
  dashboardKeys,
  percentChange,
  type AttentionTone,
  type OrdersDashboard,
} from '@/features/dashboard/dashboard-api'
import { GettingStartedCard } from '@/features/dashboard/getting-started-card'
import { IntegrationsCard } from '@/features/dashboard/integrations-card'
import { OrderQueueCard } from '@/features/dashboard/order-queue-card'
import { SalesChart } from '@/features/dashboard/sales-chart'
import { UpdatesCard } from '@/features/dashboard/updates-card'
import { nfeApi } from '@/features/fiscal/nfe-api'
import { cancellableCount } from '@/features/fiscal/invoice'
import { inventoryApi } from '@/features/inventory/inventory-api'
import { listingsApi } from '@/features/listings/listings-api'
import { CHANNEL_LABELS, FILTER_CHANNELS } from '@/features/orders/order-status'
import { planAttentionItems } from '@/features/plan/plan'
import { planApi, planKeys } from '@/features/plan/plan-api'
import { privacyApi, privacyKeys } from '@/features/privacy/privacy-api'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { RunningOutCard } from '@/features/inventory/running-out-card'
import { useQuestionsSummary } from '@/features/messages/use-messages'

const REFRESH_MS = 60_000

export function DashboardPage() {
  const { me } = useAuth()
  const firstName = me?.user.name.split(' ')[0] ?? ''

  const dashboard = useQuery({
    queryKey: dashboardKeys.summary,
    queryFn: ({ signal }) => dashboardApi.summary(signal),
    refetchInterval: REFRESH_MS,
  })
  const today = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground first-letter:uppercase">{today}</p>
          <h1 className="text-2xl font-semibold tracking-tight">
            Olá, <span className="text-mark">{firstName}</span>!
          </h1>
          <p className="text-muted-foreground">Veja como está a operação da {me?.tenant.name}.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to="/produtos/novo">
              <Tag />
              Novo produto
            </Link>
          </Button>
          <Button asChild>
            <Link to="/pedidos/novo">
              <Plus />
              Novo pedido
            </Link>
          </Button>
        </div>
      </div>

      <GettingStartedCard />

      <div className="grid gap-6 xl:grid-cols-3">
        <OrderQueueCard dashboard={dashboard.data} className="xl:col-span-2" />
        <IntegrationsCard />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <SalesCard data={dashboard.data} className="xl:col-span-2" />
        <AttentionCard dashboard={dashboard.data} />
      </div>

      <RunningOutCard limit={5} showLink />

      <UpdatesCard />
    </div>
  )
}

/* ------------------------------------------------------------------ */

/**
 * Vendas em um bloco só: os números do período, o gráfico dos 30 dias e a
 * divisão por canal.
 */
function SalesCard({ data, className }: { data?: OrdersDashboard; className?: string }) {
  const metrics: Array<{ label: string; icon: LucideIcon; value?: string; hint?: ReactNode }> = [
    {
      label: 'Vendas hoje',
      icon: Wallet,
      value: data && formatMoney(data.today.revenue),
      hint: data && `${data.today.orders} ${data.today.orders === 1 ? 'pedido' : 'pedidos'}`,
    },
    {
      label: 'Em 30 dias',
      icon: TrendingUp,
      value: data && formatMoney(data.period.revenue),
      hint: data && <Change current={data.period.revenue} previous={data.previousPeriod.revenue} />,
    },
    {
      label: 'Pedidos em 30 dias',
      icon: ShoppingCart,
      value: data && String(data.period.orders),
      hint: data && <Change current={data.period.orders} previous={data.previousPeriod.orders} />,
    },
    {
      label: 'Ticket médio',
      icon: Receipt,
      value: data && formatMoney(data.period.averageTicket),
      hint: data && (
        <Change current={data.period.averageTicket} previous={data.previousPeriod.averageTicket} />
      ),
    },
  ]
  const total = data?.period.revenue ?? 0

  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div className="space-y-1">
          <CardTitle>Vendas</CardTitle>
          <CardDescription>
            Pedidos com pagamento confirmado, pelo dia do pagamento.
          </CardDescription>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/financeiro">
            Financeiro
            <ArrowRight />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-6">
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {metrics.map(({ label, icon: Icon, value, hint }) => (
            <div key={label} className="space-y-1">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Icon className="size-3.5" aria-hidden />
                {label}
              </dt>
              {value === undefined ? (
                <dd>
                  <Skeleton className="h-6 w-24" />
                </dd>
              ) : (
                <>
                  <dd className="text-lg font-semibold tracking-tight tabular-nums">{value}</dd>
                  <dd className="text-xs text-muted-foreground">{hint}</dd>
                </>
              )}
            </div>
          ))}
        </dl>
        {data ? <SalesChart days={data.daily} /> : <Skeleton className="h-56 w-full" />}
        {data && data.byChannel.length > 0 && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {data.byChannel.map((c) => {
              const label = (
                <>
                  <span className="font-medium text-foreground">{CHANNEL_LABELS[c.channel]}</span>{' '}
                  {formatMoney(c.revenue)} · {total > 0 ? Math.round((c.revenue / total) * 100) : 0}
                  %
                </>
              )
              const days = data.daily
              return (
                <li key={c.channel}>
                  {FILTER_CHANNELS.includes(c.channel) && days.length > 0 ? (
                    <Link
                      to={`/pedidos?${new URLSearchParams({ canal: c.channel, de: days[0].date, ate: days[days.length - 1].date })}`}
                      className="inline-flex min-h-6 items-center rounded-sm hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      title={`Ver os pedidos de ${CHANNEL_LABELS[c.channel]} nos últimos 30 dias`}
                    >
                      {label}
                    </Link>
                  ) : (
                    label
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

/** "+12% vs. 30 dias anteriores", com seta e cor (subiu, caiu ou igual). */
function Change({ current, previous }: { current: number; previous: number }) {
  const change = percentChange(current, previous)
  if (change === null) {
    return (
      <span>{current > 0 ? 'Sem vendas nos 30 dias anteriores' : 'Sem vendas no período'}</span>
    )
  }
  const Icon = change >= 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className="inline-flex items-center gap-1">
      <span
        className={cn(
          'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium',
          change > 0 && 'bg-success/15 text-success',
          change < 0 && 'bg-destructive/15 text-destructive',
          change === 0 && 'bg-muted text-muted-foreground',
        )}
      >
        <Icon className="size-3" aria-hidden />
        {change > 0 ? '+' : ''}
        {change}%
      </span>
      vs. 30 dias anteriores
    </span>
  )
}

const TONE: Record<AttentionTone, { icon: LucideIcon; className: string }> = {
  urgent: { icon: CircleAlert, className: 'bg-destructive/15 text-destructive' },
  warning: { icon: TriangleAlert, className: 'bg-warning/15 text-warning' },
  info: { icon: Info, className: 'bg-sky/15 text-sky' },
}

/** Pendências de todas as áreas, com link para resolver. */
function AttentionCard({ dashboard }: { dashboard?: OrdersDashboard }) {
  const nfe = useQuery({
    queryKey: ['nfe-pending'],
    queryFn: ({ signal }) => nfeApi.pending(signal),
  })
  const fiscal = useQuery({
    queryKey: ['nfe-pending-products', 'count'],
    queryFn: ({ signal }) => catalogApi.list({ fiscal: 'pending', pageSize: 1 }, signal),
  })
  const stock = useQuery({
    queryKey: ['stock', 'counts'],
    queryFn: ({ signal }) => inventoryApi.stock({ pageSize: 1 }, signal),
  })
  const listings = useQuery({
    queryKey: ['meli-listings', 'counts'],
    queryFn: ({ signal }) => listingsApi.list({ pageSize: 1 }, signal),
  })
  const canEditCompany = useCan('company.edit')
  const questions = useQuestionsSummary()
  const privacy = useQuery({
    queryKey: privacyKeys.all,
    queryFn: ({ signal }) => privacyApi.list(signal),
    enabled: canEditCompany,
  })

  const plan = useQuery({
    queryKey: planKeys.current,
    queryFn: ({ signal }) => planApi.get(signal),
  })
  const loading = !dashboard
  const items = [
    ...attentionItems({
      dashboard: dashboard?.attention,
      invoiceOrders: nfe.data?.orders.length,
      invoicesToCancel: cancellableCount(nfe.data?.cancelPending),
      returnsWithoutInvoice: nfe.data?.returnPending.length,
      unusedInvoiceNumbers: nfe.data?.unusedNumbers,
      companyIssues: nfe.data?.company.filter((i) => i.scope === 'company').length,
      certificateIssues: nfe.data
        ? [...nfe.data.company, ...nfe.data.companyWarnings].filter(
            (i) => i.scope === 'certificate',
          ).length
        : undefined,
      productsFiscalPending: fiscal.data?.total,
      outOfStock: stock.data?.counts.outOfStock,
      listingsReady: listings.data?.counts.ready,
      listingsRejected: listings.data?.scopeCounts.rejected,
      listingsChanged: listings.data?.scopeCounts.changed,
      privacyPending: privacy.data?.pending,
      staleQuestions: questions.data?.stale,
    }),
    // Plano: cota perto do fim e teste acabando (por último: informativo).
    ...planAttentionItems(plan.data),
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Precisa da sua atenção</CardTitle>
        <CardDescription>O que está esperando por você em cada área.</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <ListSkeleton />
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-success/15 text-success">
              <CircleCheck className="size-6" aria-hidden />
            </span>
            <p className="font-medium">Tudo em dia</p>
            <p className="text-sm text-muted-foreground">Nenhuma pendência no momento.</p>
          </div>
        ) : (
          <ul className="-mx-2 space-y-1">
            {items.map((item) => {
              const { icon: Icon, className } = TONE[item.tone]
              return (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent/50"
                  >
                    <span
                      className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-lg',
                        className,
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1 text-sm">{item.label}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums">
                      {item.badge ?? item.count}
                    </span>
                    <ArrowRight
                      className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-9 w-full" />
      ))}
    </div>
  )
}
