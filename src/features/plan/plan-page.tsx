import { useQuery } from '@tanstack/react-query'
import { Check, CircleAlert, Clock, Minus, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { PageHeader } from '@/components/page-header'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { bytesLabel, METER_LABELS, meterText, trialText } from './plan'
import {
  planApi,
  planKeys,
  type CompanyPlan,
  type PlanDefinition,
  type UsageLevel,
  type UsageMeter,
} from './plan-api'

const MONTH = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'America/Sao_Paulo',
})

const BAR: Record<UsageLevel, string> = {
  ok: 'bg-primary',
  warning: 'bg-warning',
  over: 'bg-destructive',
}

/** /plano: plano da empresa, teste grátis, uso do mês e comparação dos planos. */
export function PlanPage() {
  const query = useQuery({
    queryKey: planKeys.current,
    queryFn: ({ signal }) => planApi.get(signal),
  })

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader
        title="Plano e uso"
        description="Seu plano, o teste grátis e quanto da cota do mês já foi usado."
      />
      {query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar o plano.'}
          </AlertDescription>
        </Alert>
      ) : !query.data ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : (
        <>
          <CurrentPlanCard data={query.data} />
          <UsageCard data={query.data} />
          <PlansCard data={query.data} />
        </>
      )}
    </div>
  )
}

function CurrentPlanCard({ data }: { data: CompanyPlan }) {
  const trial = trialText(data.trial)
  return (
    <Card>
      <CardHeader>
        <CardDescription>Seu plano</CardDescription>
        <CardTitle className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-2xl">
          {data.plan.name}
          <span className="text-base font-normal text-muted-foreground">
            {formatMoney(data.plan.monthlyPrice)} por mês
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {trial && (
          <p
            className={cn(
              'flex items-center gap-2 text-sm',
              data.trial.active ? 'text-foreground' : 'text-warning-foreground',
            )}
          >
            <Clock className="size-4 shrink-0" aria-hidden />
            {trial}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          A contratação e a troca de plano pelo sistema chegam em breve.
        </p>
      </CardContent>
    </Card>
  )
}

function UsageCard({ data }: { data: CompanyPlan }) {
  const month = MONTH.format(new Date(data.period.from))
  const { count, amount } = data.invoiceOverage
  return (
    <Card>
      <CardHeader>
        <CardTitle>Uso em {month}</CardTitle>
        <CardDescription>
          Pedidos e NF-e contam do primeiro dia do mês até hoje (horário de Brasília).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <ul className="grid gap-5 sm:grid-cols-2">
          {data.meters.map((m) => (
            <MeterRow key={m.id} meter={m} />
          ))}
        </ul>
        {count > 0 && (
          <Alert>
            <CircleAlert />
            <AlertDescription>
              {count} NF-e além da cota neste mês: {formatMoney(amount)} na próxima mensalidade.
            </AlertDescription>
          </Alert>
        )}
        <p className="text-xs text-muted-foreground">
          A emissão de notas nunca é bloqueada: cada NF-e além da cota custa{' '}
          {formatMoney(data.plan.invoiceOveragePrice)} e entra na mensalidade seguinte. Os XML
          fiscais não contam no armazenamento.
        </p>
      </CardContent>
    </Card>
  )
}

function MeterRow({ meter }: { meter: UsageMeter }) {
  const label = METER_LABELS[meter.id]
  const width = Math.min(100, meter.percent ?? 0)
  return (
    <li className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground tabular-nums">{meterText(meter)}</span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={meter.limit}
        aria-valuenow={meter.used ?? undefined}
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-700', BAR[meter.level])}
          style={{ width: `${width}%` }}
        />
      </div>
      {meter.percent !== null && (
        <p
          className={cn(
            'text-xs',
            meter.level === 'ok' && 'text-muted-foreground',
            meter.level === 'warning' && 'text-warning-foreground',
            meter.level === 'over' && 'text-destructive',
          )}
        >
          {meter.percent}% usado
        </p>
      )}
    </li>
  )
}

const ROWS: Array<{ label: string; value: (p: PlanDefinition) => ReactNode }> = [
  { label: 'Mensalidade', value: (p) => formatMoney(p.monthlyPrice) },
  { label: 'Pedidos por mês', value: (p) => p.limits.orders.toLocaleString('pt-BR') },
  { label: 'NF-e inclusas por mês', value: (p) => p.limits.invoices.toLocaleString('pt-BR') },
  { label: 'NF-e além da cota', value: (p) => formatMoney(p.invoiceOveragePrice) },
  {
    label: 'Contas por canal',
    value: (p) =>
      p.limits.accountsPerChannel === null ? 'Ilimitadas' : p.limits.accountsPerChannel,
  },
  { label: 'Usuários', value: (p) => p.limits.users },
  {
    label: 'Bling (ERP)',
    value: (p) =>
      p.limits.bling ? (
        <Check className="mx-auto size-4 text-success" aria-label="Sim" />
      ) : (
        <Minus className="mx-auto size-4 text-muted-foreground" aria-label="Não" />
      ),
  },
  { label: 'Fotos e anexos', value: (p) => bytesLabel(p.limits.storageBytes) },
  { label: 'Suporte', value: (p) => p.support },
]

function PlansCard({ data }: { data: CompanyPlan }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Planos</CardTitle>
        <CardDescription>
          Todos os planos têm catálogo, estoque, anúncios, pedidos, nota fiscal, financeiro e
          mensagens.
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full min-w-[32rem] text-sm">
          <thead>
            <tr className="border-b">
              <th className="py-2 pr-4 text-left font-medium text-muted-foreground" scope="col">
                <span className="sr-only">Item</span>
              </th>
              {data.plans.map((p) => (
                <th
                  key={p.id}
                  scope="col"
                  className={cn(
                    'px-3 py-2 text-center font-semibold',
                    p.id === data.plan.id && 'text-mark',
                  )}
                >
                  {p.name}
                  {p.id === data.plan.id && (
                    <span className="block text-xs font-normal">Seu plano</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {ROWS.map((row) => (
              <tr key={row.label}>
                <th scope="row" className="py-2 pr-4 text-left font-normal text-muted-foreground">
                  {row.label}
                </th>
                {data.plans.map((p) => (
                  <td
                    key={p.id}
                    className={cn(
                      'px-3 py-2 text-center tabular-nums',
                      p.id === data.plan.id && 'bg-mark/5',
                    )}
                  >
                    {row.value(p)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}
