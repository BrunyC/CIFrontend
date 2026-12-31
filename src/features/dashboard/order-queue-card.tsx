import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CircleAlert,
  Clock,
  CreditCard,
  PackageCheck,
  PackageOpen,
  Truck,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ordersApi } from '@/features/orders/orders-api'
import { cn } from '@/lib/utils'
import type { OrdersDashboard } from './dashboard-api'

const REFRESH_MS = 60_000

interface Stage {
  id: string
  label: string
  icon: LucideIcon
  to: string
  count?: number
}

/**
 * Fila dos pedidos: do pagamento ao envio, com os prazos de despacho que
 * vencem hoje ou já passaram (sem os do Full, que o canal despacha).
 */
export function OrderQueueCard({
  dashboard,
  className,
}: {
  dashboard?: OrdersDashboard
  className?: string
}) {
  const counts = useQuery({
    queryKey: ['orders', 'list', { pageSize: 1, dispatch: true }],
    queryFn: ({ signal }) => ordersApi.list({ pageSize: 1, dispatch: true }, signal),
    refetchInterval: REFRESH_MS,
  })
  const c = counts.data?.counts
  const stages: Stage[] = [
    {
      id: 'payment',
      label: 'Aguardando pagamento',
      icon: CreditCard,
      to: '/pedidos?status=pending_payment',
      count: dashboard?.attention.awaitingPayment,
    },
    {
      id: 'prepare',
      label: 'A preparar',
      icon: PackageOpen,
      to: '/expedicao?etapa=preparar',
      count: c?.paid,
    },
    {
      id: 'ready',
      label: 'Prontos para enviar',
      icon: PackageCheck,
      to: '/expedicao?etapa=prontos',
      count: c?.ready_to_ship,
    },
    {
      id: 'shipped',
      label: 'Enviados hoje',
      icon: Truck,
      to: '/expedicao?etapa=enviados',
      count: dashboard?.dispatch.shippedToday,
    },
  ]
  const dispatch = dashboard?.dispatch

  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div className="space-y-1">
          <CardTitle>Fila de pedidos</CardTitle>
          <CardDescription>Do pagamento ao envio, em todos os canais.</CardDescription>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/expedicao">
            Expedição
            <ArrowRight />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <ol className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {stages.map(({ id, label, icon: Icon, to, count }) => (
            <li key={id}>
              <Link
                to={to}
                className="group flex h-full flex-col gap-2 rounded-lg border p-3 transition-colors hover:bg-accent/50"
              >
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {label}
                </span>
                {count === undefined ? (
                  <Skeleton className="mt-auto h-8 w-12" />
                ) : (
                  <span className="mt-auto text-2xl font-semibold tracking-tight tabular-nums">
                    {count}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ol>
        {dispatch && (dispatch.overdue > 0 || dispatch.dueToday > 0) ? (
          <div className="flex flex-wrap gap-2">
            {dispatch.overdue > 0 && (
              <DeadlineAlert
                icon={CircleAlert}
                className="bg-destructive/10 text-destructive"
                text={`${dispatch.overdue} ${dispatch.overdue === 1 ? 'pedido com despacho atrasado' : 'pedidos com despacho atrasado'}`}
              />
            )}
            {dispatch.dueToday > 0 && (
              <DeadlineAlert
                icon={Clock}
                className="bg-warning/15 text-warning-foreground"
                text={`${dispatch.dueToday} ${dispatch.dueToday === 1 ? 'pedido precisa ser despachado hoje' : 'pedidos precisam ser despachados hoje'}`}
              />
            )}
          </div>
        ) : (
          dispatch && (
            <p className="text-sm text-muted-foreground">
              Nenhum despacho atrasado ou vencendo hoje.
            </p>
          )
        )}
      </CardContent>
    </Card>
  )
}

function DeadlineAlert({
  icon: Icon,
  className,
  text,
}: {
  icon: LucideIcon
  className: string
  text: string
}) {
  return (
    <Link
      to="/expedicao"
      className={cn(
        'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-opacity hover:opacity-80',
        className,
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      {text}
      <ArrowRight className="size-4" aria-hidden />
    </Link>
  )
}
