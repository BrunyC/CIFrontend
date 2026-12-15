import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Info,
  Scale,
  TrendingDown,
  type LucideIcon,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { PageHeader } from '@/components/page-header'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ApiError } from '@/lib/api'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { useCan } from '@/features/auth/permissions'
import { CashFlowChart } from './cash-flow-chart'
import { CASH_FLOW_HORIZONS, DEFAULT_HORIZON, isHorizon } from './cash-flow'
import { dayLabel } from './expenses'
import { financeApi, financeKeys, type CashFlow } from './finance-api'
import { FinanceNav } from './finance-nav'

/** /financeiro/fluxo-de-caixa: o que entra e sai nos próximos dias. */
export function CashFlowPage() {
  const allowed = useCan('finance.view')
  if (!allowed) {
    return (
      <div className="max-w-3xl space-y-6">
        <PageHeader title="Financeiro" />
        <Alert>
          <Info />
          <AlertDescription>
            Você não tem permissão para ver o financeiro. Peça ao proprietário ou a um
            administrador.
          </AlertDescription>
        </Alert>
      </div>
    )
  }
  return <CashFlowView />
}

function CashFlowView() {
  const [params, setParams] = useSearchParams()
  const requested = Number(params.get('dias'))
  const days = isHorizon(requested) ? requested : DEFAULT_HORIZON
  const query = useQuery({
    queryKey: financeKeys.cashFlow(days),
    queryFn: ({ signal }) => financeApi.cashFlow(days, signal),
    placeholderData: keepPreviousData,
  })
  const data = query.data

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financeiro"
        description="Previsão do que entra (vendas a liberar pelos canais) e do que sai (contas a pagar) nos próximos dias."
      />
      <FinanceNav />

      <div className="flex flex-wrap items-end gap-2">
        <div className="grid gap-1">
          <Label htmlFor="cashflow-days" className="text-xs text-muted-foreground">
            Próximos
          </Label>
          <Select
            value={String(days)}
            onValueChange={(v) =>
              setParams(
                (prev) => {
                  const p = new URLSearchParams(prev)
                  if (Number(v) === DEFAULT_HORIZON) p.delete('dias')
                  else p.set('dias', v)
                  return p
                },
                { replace: true },
              )
            }
          >
            <SelectTrigger id="cashflow-days" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CASH_FLOW_HORIZONS.map((h) => (
                <SelectItem key={h} value={String(h)}>
                  {h} dias
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {query.isError ? (
        <Alert variant="destructive">
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar o fluxo de caixa.'}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Tiles data={data} />
          {data && (data.late.in > 0 || data.late.out > 0) && <LateNotice data={data} />}
          <Card className={cn('transition-opacity', query.isPlaceholderData && 'opacity-60')}>
            <CardHeader>
              <CardTitle>Saldo previsto dia a dia</CardTitle>
              <CardDescription>
                Acumulado a partir de hoje: acima da linha sobra dinheiro, abaixo falta. Não inclui
                o saldo que você já tem no banco.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data ? <CashFlowChart days={data.days} /> : <Skeleton className="h-64 w-full" />}
            </CardContent>
          </Card>
          {data && <Movements data={data} />}
        </>
      )}
    </div>
  )
}

function Tiles({ data }: { data?: CashFlow }) {
  const tiles: Array<{
    label: string
    icon: LucideIcon
    accent: string
    value?: string
    hint?: string
    danger?: boolean
  }> = [
    {
      label: 'Entradas previstas',
      icon: ArrowDownLeft,
      accent: 'bg-mark/15 text-mark',
      value: data && formatMoney(data.totals.in),
      hint: 'Vendas a liberar pelos canais',
    },
    {
      label: 'Saídas previstas',
      icon: ArrowUpRight,
      accent: 'bg-warning/15 text-warning',
      value: data && formatMoney(data.totals.out),
      hint: 'Contas a pagar sem baixa',
    },
    {
      label: 'Saldo do período',
      icon: Scale,
      accent: 'bg-sky/15 text-sky',
      value: data && formatMoney(data.totals.net),
      hint: data && (data.totals.net < 0 ? 'Sai mais do que entra' : 'Entra mais do que sai'),
      danger: !!data && data.totals.net < 0,
    },
    {
      label: 'Pior momento',
      icon: TrendingDown,
      accent: 'bg-destructive/10 text-destructive',
      value: data && (data.lowest ? formatMoney(data.lowest.balance) : formatMoney(0)),
      hint:
        data &&
        (data.lowest
          ? `${data.lowest.balance < 0 ? 'Falta' : 'Sobra'} em ${dayLabel(data.lowest.date)}`
          : 'Sem movimento no período'),
      danger: !!data?.lowest && data.lowest.balance < 0,
    },
  ]
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {tiles.map(({ label, icon: Icon, accent, value, hint, danger }) => (
        <Card key={label} className={cn(danger && 'border-destructive/40')}>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">{label}</p>
              <span className={cn('flex size-9 items-center justify-center rounded-lg', accent)}>
                <Icon className="size-4.5" aria-hidden />
              </span>
            </div>
            {value === undefined ? (
              <Skeleton className="h-8 w-32" />
            ) : (
              <p
                className={cn('text-2xl font-semibold tabular-nums', danger && 'text-destructive')}
              >
                {value}
              </p>
            )}
            <p className="text-xs text-muted-foreground">{hint ?? ' '}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function LateNotice({ data }: { data: CashFlow }) {
  const parts = [
    data.late.out > 0 && (
      <>
        {formatMoney(data.late.out)} em{' '}
        <Link
          to="/financeiro/contas-a-pagar?situacao=overdue"
          className="underline underline-offset-4"
        >
          contas vencidas
        </Link>
      </>
    ),
    data.late.in > 0 && <>{formatMoney(data.late.in)} de vendas que já deviam ter liberado</>,
  ].filter(Boolean)
  return (
    <Alert>
      <AlertTriangle />
      <AlertDescription>
        <span>
          Contados em hoje:{' '}
          {parts.map((p, i) => (
            <span key={i}>
              {i > 0 && ' e '}
              {p}
            </span>
          ))}
          .
        </span>
      </AlertDescription>
    </Alert>
  )
}

/** Só os dias com movimento, com o saldo acumulado. */
function Movements({ data }: { data: CashFlow }) {
  const rows = data.days.filter((d) => d.in > 0 || d.out > 0)
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nada a receber nem a pagar nos próximos {data.days.length} dias.
      </p>
    )
  }
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold tracking-tight">Dias com movimento</h2>
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">Dia</TableHead>
              <TableHead className="text-right">Entra</TableHead>
              <TableHead className="text-right">Sai</TableHead>
              <TableHead className="pr-6 text-right">Saldo acumulado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((d) => (
              <TableRow key={d.date}>
                <TableCell className="pl-6 tabular-nums">
                  {d.date === data.from ? 'Hoje' : dayLabel(d.date)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {d.in > 0 ? formatMoney(d.in) : '—'}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {d.out > 0 ? formatMoney(-d.out) : '—'}
                </TableCell>
                <TableCell
                  className={cn(
                    'pr-6 text-right font-medium tabular-nums',
                    d.balance < 0 && 'text-destructive',
                  )}
                >
                  {formatMoney(d.balance)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}
