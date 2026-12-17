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
import { ProductThumbnail } from '@/components/product-thumbnail'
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
import { SalesChart } from '@/features/dashboard/sales-chart'
import { nfeApi } from '@/features/fiscal/nfe-api'
import { cancellableCount } from '@/features/fiscal/invoice'
import { useMeliAccounts, useNuvemshopStores } from '@/features/integrations/use-integrations'
import { inventoryApi } from '@/features/inventory/inventory-api'
import { listingsApi } from '@/features/listings/listings-api'
import { OrderStatusBadge } from '@/features/orders/order-status-badge'
import { CHANNEL_LABELS } from '@/features/orders/order-status'
import { ordersApi } from '@/features/orders/orders-api'
import { privacyApi, privacyKeys } from '@/features/privacy/privacy-api'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'

const REFRESH_MS = 60_000

export function DashboardPage() {
  const { me } = useAuth()
  const firstName = me?.user.name.split(' ')[0] ?? ''

  const dashboard = useQuery({
    queryKey: dashboardKeys.summary,
    queryFn: ({ signal }) => dashboardApi.summary(signal),
    refetchInterval: REFRESH_MS,
  })
  const recent = useQuery({
    queryKey: ['orders', 'list', { pageSize: 6 }],
    queryFn: ({ signal }) => ordersApi.list({ pageSize: 6 }, signal),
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
          <p className="text-muted-foreground">Veja como estão as vendas da {me?.tenant.name}.</p>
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

      <StatTiles data={dashboard.data} />

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Vendas nos últimos 30 dias</CardTitle>
            <CardDescription>
              Pedidos com pagamento confirmado, pelo dia do pagamento.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1">
            {dashboard.data ? (
              <SalesChart days={dashboard.data.daily} />
            ) : (
              <Skeleton className="h-56 w-full" />
            )}
          </CardContent>
        </Card>

        <AttentionCard dashboard={dashboard.data} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <ChannelsCard data={dashboard.data} />
        <TopProductsCard data={dashboard.data} />
        <Card className="lg:col-span-2 xl:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="space-y-1">
              <CardTitle>Últimos pedidos</CardTitle>
              <CardDescription>Os mais recentes de todos os canais.</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/pedidos">
                Ver todos
                <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recent.data ? (
              recent.data.items.length === 0 ? (
                <EmptyLine>Nenhum pedido ainda.</EmptyLine>
              ) : (
                <ul className="-mx-2 divide-y divide-border/60">
                  {recent.data.items.map((o) => (
                    <li key={o.id}>
                      <Link
                        to={`/pedidos/${o.id}`}
                        className="flex items-center gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-accent/50"
                      >
                        <span className="w-10 text-sm font-semibold tabular-nums">#{o.number}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm">{o.customerName}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {CHANNEL_LABELS[o.channel]}
                          </span>
                        </span>
                        <OrderStatusBadge status={o.status} className="hidden sm:inline-flex" />
                        <span className="w-24 text-right text-sm font-medium tabular-nums">
                          {formatMoney(o.total)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )
            ) : (
              <ListSkeleton />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */

function StatTiles({ data }: { data?: OrdersDashboard }) {
  const tiles: Array<{
    label: string
    icon: LucideIcon
    accent: string
    value?: string
    hint?: ReactNode
  }> = [
    {
      label: 'Vendas hoje',
      icon: Wallet,
      accent: 'bg-mark/15 text-mark',
      value: data && formatMoney(data.today.revenue),
      hint: data && `${data.today.orders} ${data.today.orders === 1 ? 'pedido' : 'pedidos'}`,
    },
    {
      label: 'Vendas em 30 dias',
      icon: TrendingUp,
      accent: 'bg-sky/15 text-sky',
      value: data && formatMoney(data.period.revenue),
      hint: data && <Change current={data.period.revenue} previous={data.previousPeriod.revenue} />,
    },
    {
      label: 'Pedidos em 30 dias',
      icon: ShoppingCart,
      accent: 'bg-purple-soft/15 text-purple-soft',
      value: data && String(data.period.orders),
      hint: data && <Change current={data.period.orders} previous={data.previousPeriod.orders} />,
    },
    {
      label: 'Ticket médio',
      icon: Receipt,
      accent: 'bg-warning/15 text-warning',
      value: data && formatMoney(data.period.averageTicket),
      hint: data && (
        <Change current={data.period.averageTicket} previous={data.previousPeriod.averageTicket} />
      ),
    },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {tiles.map(({ label, icon: Icon, accent, value, hint }, i) => (
        <Card
          key={label}
          className="animate-in duration-500 fade-in slide-in-from-bottom-2 fill-mode-both"
          style={{ animationDelay: `${i * 60}ms` }}
        >
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">{label}</p>
              <span className={cn('flex size-9 items-center justify-center rounded-lg', accent)}>
                <Icon className="size-4.5" aria-hidden />
              </span>
            </div>
            {value === undefined ? (
              <>
                <Skeleton className="h-8 w-32" />
                <Skeleton className="h-4 w-24" />
              </>
            ) : (
              <>
                <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
                <div className="text-xs text-muted-foreground">{hint}</div>
              </>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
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
  const statusCounts = useQuery({
    queryKey: ['orders', 'list', { pageSize: 1 }],
    queryFn: ({ signal }) => ordersApi.list({ pageSize: 1 }, signal),
    refetchInterval: REFRESH_MS,
  })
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
  const accounts = useMeliAccounts()
  const stores = useNuvemshopStores()
  const canEditCompany = useCan('company.edit')
  const privacy = useQuery({
    queryKey: privacyKeys.all,
    queryFn: ({ signal }) => privacyApi.list(signal),
    enabled: canEditCompany,
  })

  const loading = !dashboard || statusCounts.isPending
  const items = attentionItems({
    dashboard: dashboard?.attention,
    paid: statusCounts.data?.counts.paid,
    readyToShip: statusCounts.data?.counts.ready_to_ship,
    invoiceOrders: nfe.data?.orders.length,
    invoicesToCancel: cancellableCount(nfe.data?.cancelPending),
    returnsWithoutInvoice: nfe.data?.returnPending.length,
    unusedInvoiceNumbers: nfe.data?.unusedNumbers,
    companyIssues: nfe.data?.company.filter((i) => i.scope === 'company').length,
    certificateIssues: nfe.data
      ? [...nfe.data.company, ...nfe.data.companyWarnings].filter((i) => i.scope === 'certificate')
          .length
      : undefined,
    productsFiscalPending: fiscal.data?.total,
    outOfStock: stock.data?.counts.outOfStock,
    listingsReady: listings.data?.counts.ready,
    listingsRejected: listings.data?.scopeCounts.rejected,
    listingsChanged: listings.data?.scopeCounts.changed,
    meliAccounts: accounts.data,
    nuvemshopStores: stores.data,
    privacyPending: privacy.data?.pending,
  })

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
                    {item.id !== 'meli' && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums">
                        {item.count}
                      </span>
                    )}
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

function ChannelsCard({ data }: { data?: OrdersDashboard }) {
  const total = data?.period.revenue ?? 0
  return (
    <Card>
      <CardHeader>
        <CardTitle>Vendas por canal</CardTitle>
        <CardDescription>Receita dos últimos 30 dias.</CardDescription>
      </CardHeader>
      <CardContent>
        {!data ? (
          <ListSkeleton rows={3} />
        ) : data.byChannel.length === 0 ? (
          <EmptyLine>Nenhuma venda nos últimos 30 dias.</EmptyLine>
        ) : (
          <ul className="space-y-4">
            {data.byChannel.map((c) => {
              const share = total > 0 ? Math.round((c.revenue / total) * 100) : 0
              return (
                <li key={c.channel} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{CHANNEL_LABELS[c.channel]}</span>
                    <span className="tabular-nums">
                      {formatMoney(c.revenue)}{' '}
                      <span className="text-xs text-muted-foreground">· {share}%</span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-700"
                      style={{ width: `${share}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {c.orders} {c.orders === 1 ? 'pedido' : 'pedidos'}
                  </p>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function TopProductsCard({ data }: { data?: OrdersDashboard }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Mais vendidos</CardTitle>
        <CardDescription>Unidades vendidas nos últimos 30 dias.</CardDescription>
      </CardHeader>
      <CardContent>
        {!data ? (
          <ListSkeleton />
        ) : data.topProducts.length === 0 ? (
          <EmptyLine>Nenhuma venda nos últimos 30 dias.</EmptyLine>
        ) : (
          <ol className="space-y-3">
            {data.topProducts.map((p, i) => (
              <li key={p.productId ?? p.name} className="flex items-center gap-3">
                <span className="w-4 text-sm font-semibold text-muted-foreground tabular-nums">
                  {i + 1}
                </span>
                <ProductThumbnail url={p.imageUrl} alt="" className="size-9" />
                <span className="min-w-0 flex-1">
                  {p.productId ? (
                    <Link
                      to={`/produtos/${p.productId}`}
                      className="block truncate text-sm hover:underline"
                    >
                      {p.name}
                    </Link>
                  ) : (
                    <span className="block truncate text-sm">{p.name}</span>
                  )}
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatMoney(p.revenue)}
                  </span>
                </span>
                <span className="text-sm font-semibold tabular-nums">
                  {p.quantity}
                  <span className="ml-0.5 text-xs font-normal text-muted-foreground">un.</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}

function EmptyLine({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>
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
