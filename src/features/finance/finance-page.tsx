import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  CalendarClock,
  Download,
  HandCoins,
  Info,
  LoaderCircle,
  Percent,
  ShoppingBag,
  Truck,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ChannelBadge } from '@/components/channel-badge'
import { EmptyState } from '@/components/empty-state'
import { ListFooter } from '@/components/list-footer'
import { PageHeader } from '@/components/page-header'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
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
import { isSalesChannel } from '@/lib/sales-channels'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { useCan } from '@/features/auth/permissions'
import { CHANNEL_LABELS } from '@/features/orders/order-status'
import type { OrderChannel } from '@/features/orders/orders-api'
import { PAYMENT_METHOD_LABELS } from '@/features/orders/payment'
import { FinanceNav } from './finance-nav'
import {
  financeApi,
  financeKeys,
  type ExpensesPaid,
  type FinanceEntry,
  type FinanceReport,
} from './finance-api'
import { CATEGORY_LABELS } from './expenses'
import {
  DEFAULT_PERIOD,
  downloadText,
  feesOf,
  marginShare,
  refundedNote,
  netShare,
  PERIODS,
  periodRange,
  releaseIn,
  type Period,
} from './finance'

const CHANNELS = Object.keys(CHANNEL_LABELS) as OrderChannel[]
const PAGE_SIZE = 20
const CUSTOM = 'personalizado'
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })
const longDate = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  timeZone: 'America/Sao_Paulo',
})
/** AAAA-MM-DD → data local sem deslocar o dia. */
const dayDate = (day: string) => new Date(`${day}T12:00:00`)

/** /financeiro: quanto as vendas renderam, por canal, e quando o dinheiro cai. */
export function FinancePage() {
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
  return <Finance />
}

function Finance() {
  const [params, setParams] = useSearchParams()
  const periodParam = params.get('periodo')
  const custom = periodParam === CUSTOM
  const period = (PERIODS.find((p) => p.value === periodParam)?.value ?? DEFAULT_PERIOD) as Period
  const preset = periodRange(period, new Date())
  const from = custom ? (params.get('de') ?? preset.from) : preset.from
  const to = custom ? (params.get('ate') ?? preset.to) : preset.to
  const channelParam = params.get('canal') as OrderChannel | null
  const channel = channelParam && CHANNELS.includes(channelParam) ? channelParam : undefined
  const page = Math.max(1, Number(params.get('pagina')) || 1)

  const q = { from, to, channel, page, pageSize: PAGE_SIZE }
  const query = useQuery({
    queryKey: financeKeys.report(q),
    queryFn: ({ signal }) => financeApi.report(q, signal),
    placeholderData: keepPreviousData,
  })
  const data = query.data
  const [exporting, setExporting] = useState(false)

  async function exportCsv() {
    setExporting(true)
    try {
      downloadText(await financeApi.export({ from, to, channel }))
      toast.success('Extrato exportado')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível exportar o extrato')
    } finally {
      setExporting(false)
    }
  }

  function update(next: Record<string, string | null>) {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(next)) {
          if (v) p.set(k, v)
          else p.delete(k)
        }
        if (!('pagina' in next)) p.delete('pagina')
        return p
      },
      { replace: true },
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financeiro"
        description="Quanto as vendas pagas renderam depois das tarifas e do frete, e quando o dinheiro fica disponível."
        actions={
          <Button
            variant="outline"
            onClick={() => void exportCsv()}
            disabled={exporting || !data || data.entries.total === 0}
          >
            {exporting ? <LoaderCircle className="animate-spin" /> : <Download />}
            Exportar extrato
          </Button>
        }
      />
      <FinanceNav />

      <div className="flex flex-wrap items-end gap-2">
        <div className="grid gap-1">
          <Label htmlFor="finance-period" className="text-xs text-muted-foreground">
            Período
          </Label>
          <Select
            value={custom ? CUSTOM : period}
            onValueChange={(v) =>
              v === CUSTOM
                ? update({ periodo: CUSTOM, de: from, ate: to })
                : update({ periodo: v === DEFAULT_PERIOD ? null : v, de: null, ate: null })
            }
          >
            <SelectTrigger id="finance-period" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIODS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
              <SelectItem value={CUSTOM}>Personalizado</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="finance-from" className="text-xs text-muted-foreground">
            De
          </Label>
          <Input
            id="finance-from"
            type="date"
            className="w-40"
            value={from}
            max={to}
            onChange={(e) =>
              e.target.value && update({ periodo: CUSTOM, de: e.target.value, ate: to })
            }
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="finance-to" className="text-xs text-muted-foreground">
            Até
          </Label>
          <Input
            id="finance-to"
            type="date"
            className="w-40"
            value={to}
            min={from}
            onChange={(e) =>
              e.target.value && update({ periodo: CUSTOM, de: from, ate: e.target.value })
            }
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="finance-channel" className="text-xs text-muted-foreground">
            Canal
          </Label>
          <Select
            value={channel ?? 'todos'}
            onValueChange={(v) => update({ canal: v === 'todos' ? null : v })}
          >
            <SelectTrigger id="finance-channel" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os canais</SelectItem>
              {CHANNELS.map((c) => (
                <SelectItem key={c} value={c}>
                  {CHANNEL_LABELS[c]}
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
              : 'Não foi possível carregar o financeiro.'}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Tiles data={data} />
          {!!data?.totals.estimated && (
            <Alert>
              <Info />
              <AlertDescription>
                {data.totals.estimated === 1
                  ? '1 venda ainda tem o líquido estimado'
                  : `${data.totals.estimated} vendas ainda têm o líquido estimado`}{' '}
                pelas tarifas: o canal confirma o valor quando o pagamento é processado.
              </AlertDescription>
            </Alert>
          )}
          {!!data?.totals.costMissing && (
            <Alert>
              <Info />
              <AlertDescription>
                <span>
                  {data.totals.costMissing === 1
                    ? '1 venda tem produto sem custo no cadastro'
                    : `${data.totals.costMissing} vendas têm produto sem custo no cadastro`}
                  : a margem aparece maior que a real.{' '}
                  <Link to="/produtos" className="underline underline-offset-4">
                    Cadastrar o custo em Produtos
                  </Link>
                </span>
              </AlertDescription>
            </Alert>
          )}
          <div className="grid gap-6 xl:grid-cols-3">
            <ChannelsCard data={data} className="xl:col-span-2" />
            <ReceivablesCard data={data} />
          </div>
          {data?.expenses && <ResultCard data={data} expenses={data.expenses} />}
          {data && (data.byPaymentMethod.length > 0 || hasRefunds(data)) && (
            <div className="grid gap-6 lg:grid-cols-2">
              {data.byPaymentMethod.length > 0 && <PaymentMethodsCard data={data} />}
              {hasRefunds(data) && <RefundsCard data={data} />}
            </div>
          )}
          <Statement
            data={data}
            stale={query.isPlaceholderData}
            onPageChange={(p) => update({ pagina: String(p) })}
          />
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */

function Tiles({ data }: { data?: FinanceReport }) {
  const t = data?.totals
  const share = t && netShare(t)
  const tiles: Array<{
    label: string
    icon: LucideIcon
    accent: string
    value?: string
    hint?: ReactNode
  }> = [
    {
      label: 'Vendido',
      icon: ShoppingBag,
      accent: 'bg-sky/15 text-sky',
      value: t && formatMoney(t.gross),
      hint: t && `${t.orders} ${t.orders === 1 ? 'venda paga' : 'vendas pagas'}`,
    },
    {
      label: 'Tarifas',
      icon: Percent,
      accent: 'bg-warning/15 text-warning',
      value: t && formatMoney(feesOf(t)),
      hint: t && 'Comissão do canal e do meio de pagamento',
    },
    {
      label: 'Frete',
      icon: Truck,
      accent: 'bg-purple-soft/15 text-purple-soft',
      value: t && formatMoney(t.shipping),
      hint: t && 'Do comprador e o que você pagou',
    },
    {
      label: 'Líquido',
      icon: Wallet,
      accent: 'bg-mark/15 text-mark',
      value: t && formatMoney(t.net),
      hint:
        t &&
        (share === null
          ? 'Sem vendas no período'
          : `${share}% do vendido fica com você${refundedNote(t.refunded)}`),
    },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {tiles.map(({ label, icon: Icon, accent, value, hint }) => (
        <Card key={label}>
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
                <p className="text-xs text-muted-foreground">{hint}</p>
              </>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

/** Estorno do canal, abaixo do líquido. */
function RefundedLine({ amount }: { amount: number }) {
  return (
    <span className="block text-xs font-normal text-muted-foreground">
      {formatMoney(-amount)} estornado
    </span>
  )
}

function ChannelName({ channel }: { channel: OrderChannel }) {
  return isSalesChannel(channel) ? (
    <ChannelBadge channel={channel} />
  ) : (
    <span className="text-sm text-muted-foreground">
      {channel === 'manual' ? 'Pedido manual' : CHANNEL_LABELS[channel]}
    </span>
  )
}

function ChannelsCard({ data, className }: { data?: FinanceReport; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Por canal</CardTitle>
        <CardDescription>Vendas pagas no período, pelo dia do pagamento.</CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        {!data ? (
          <div className="space-y-2 px-6">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : data.byChannel.length === 0 ? (
          <p className="px-6 py-6 text-center text-sm text-muted-foreground">
            Nenhuma venda paga no período.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Canal</TableHead>
                <TableHead className="text-right">Vendas</TableHead>
                <TableHead className="text-right">Vendido</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Tarifas</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Frete</TableHead>
                <TableHead className="text-right">Líquido</TableHead>
                <TableHead className="hidden pr-6 text-right md:table-cell">Margem</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.byChannel.map((c) => (
                <TableRow key={c.channel}>
                  <TableCell className="pl-6">
                    <ChannelName channel={c.channel} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{c.orders}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(c.gross)}</TableCell>
                  <TableCell className="hidden text-right text-muted-foreground tabular-nums sm:table-cell">
                    {formatMoney(-feesOf(c))}
                  </TableCell>
                  <TableCell className="hidden text-right text-muted-foreground tabular-nums sm:table-cell">
                    {formatMoney(-c.shipping)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatMoney(c.net)}
                    {c.refunded > 0 && <RefundedLine amount={c.refunded} />}
                  </TableCell>
                  <TableCell className="hidden pr-6 text-right font-medium tabular-nums md:table-cell">
                    <Margin net={c.net} cost={c.cost} missing={c.costMissing > 0} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

function hasRefunds(data: FinanceReport): boolean {
  return data.refunds.refunded.orders > 0 || data.refunds.pending.orders > 0
}

/** Pedidos manuais por forma de pagamento (o canal recebe pelos dele). */
function PaymentMethodsCard({ data }: { data: FinanceReport }) {
  const total = data.byPaymentMethod.reduce((sum, m) => sum + m.gross, 0)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Por forma de pagamento</CardTitle>
        <CardDescription>
          Pedidos manuais pagos no período. Os dos canais o próprio canal recebe.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border/60">
          {data.byPaymentMethod.map((m) => (
            <li key={m.method ?? 'none'} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block">
                  {m.method ? PAYMENT_METHOD_LABELS[m.method] : 'Forma não informada'}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {m.orders} {m.orders === 1 ? 'venda' : 'vendas'}
                  {total > 0 && <> · {Math.round((m.gross / total) * 100)}%</>}
                </span>
              </span>
              <span className="font-medium tabular-nums">{formatMoney(m.gross)}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

/** Dinheiro devolvido a clientes no período e o que ainda falta devolver. */
/**
 * Resultado do período: líquido das vendas menos as contas pagas, e para
 * onde foi o dinheiro (por categoria, barras de uma cor com o valor ao lado).
 */
function ResultCard({ data, expenses }: { data: FinanceReport; expenses: ExpensesPaid }) {
  const result = data.result ?? 0
  const top = expenses.byCategory[0]?.amount ?? 0
  return (
    <Card>
      <CardHeader>
        <CardTitle>Resultado do período</CardTitle>
        <CardDescription>
          O líquido das vendas menos o custo dos produtos vendidos e as contas pagas no período
          (pela data da baixa).
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-2">
        <ul className="divide-y divide-border/60">
          <li className="flex items-center gap-3 py-2.5 text-sm">
            <span className="flex-1">Líquido das vendas</span>
            <span className="font-medium tabular-nums">{formatMoney(data.totals.net)}</span>
          </li>
          <li className="flex items-center gap-3 py-2.5 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block">Custo dos produtos</span>
              <span className="block text-xs text-muted-foreground">{costHint(data)}</span>
            </span>
            <span className="font-medium tabular-nums">{formatMoney(-data.totals.cost)}</span>
          </li>
          <li className="flex items-center gap-3 py-2.5 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block">Contas pagas</span>
              <span className="block text-xs text-muted-foreground">
                {expenses.count} {expenses.count === 1 ? 'conta' : 'contas'}
              </span>
            </span>
            <span className="font-medium tabular-nums">{formatMoney(-expenses.amount)}</span>
          </li>
          <li className="flex items-center gap-3 py-2.5">
            <span className="flex flex-1 items-center gap-1.5 font-medium">
              {result < 0 && <AlertTriangle className="size-4 text-destructive" aria-hidden />}
              {result < 0 ? 'Faltou no período' : 'Sobrou no período'}
            </span>
            <span
              className={cn('text-lg font-semibold tabular-nums', result < 0 && 'text-destructive')}
            >
              {formatMoney(result)}
            </span>
          </li>
        </ul>
        <div>
          <p className="mb-2 text-sm font-medium">Contas pagas por categoria</p>
          {expenses.byCategory.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma conta paga no período.{' '}
              <Link to="/financeiro/contas-a-pagar" className="underline underline-offset-4">
                Ver contas a pagar
              </Link>
            </p>
          ) : (
            <ul className="space-y-2.5">
              {expenses.byCategory.map((c) => (
                <li key={c.category} className="text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate">{CATEGORY_LABELS[c.category]}</span>
                    <span className="font-medium tabular-nums">{formatMoney(c.amount)}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-muted" aria-hidden>
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${top > 0 ? Math.max(2, (c.amount / top) * 100) : 0}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

/** Margem bruta (líquido menos custo dos produtos) e a parte do vendido. */
function costHint(data: FinanceReport): string {
  const t = data.totals
  const share = marginShare(t)
  const margin = `Margem ${formatMoney(t.net - t.cost)}${share === null ? '' : ` (${share}% do vendido)`}`
  return t.costMissing > 0 ? `${margin} · ${t.costMissing} sem custo` : margin
}

/** Líquido menos o custo dos produtos; sem custo nenhum, não inventa margem. */
function Margin({ net, cost, missing }: { net: number; cost: number; missing: boolean }) {
  if (missing && cost === 0) {
    return <span className="text-xs font-normal text-muted-foreground">sem custo</span>
  }
  const margin = net - cost
  return (
    <>
      <span className={cn(margin < 0 && 'text-destructive')}>{formatMoney(margin)}</span>
      {missing && (
        <span className="block text-xs font-normal text-muted-foreground">custo incompleto</span>
      )}
    </>
  )
}

function RefundsCard({ data }: { data: FinanceReport }) {
  const { refunded, pending } = data.refunds
  return (
    <Card>
      <CardHeader>
        <CardTitle>Reembolsos</CardTitle>
        <CardDescription>
          Pedidos manuais pagos e depois cancelados ou devolvidos. Eles já saem das vendas; aqui
          fica o dinheiro que voltou ao cliente.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border/60">
          <li className="flex items-center gap-3 py-2.5 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block">Devolvido no período</span>
              <span className="block text-xs text-muted-foreground">
                {refunded.orders} {refunded.orders === 1 ? 'pedido' : 'pedidos'}
              </span>
            </span>
            <span className="font-medium tabular-nums">{formatMoney(refunded.amount)}</span>
          </li>
          <li className="flex items-center gap-3 py-2.5 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block">A devolver</span>
              <span
                className={cn(
                  'block text-xs',
                  pending.orders > 0 ? 'text-warning-foreground' : 'text-muted-foreground',
                )}
              >
                {pending.orders > 0 ? (
                  <Link
                    to="/pedidos?reembolso=pendente"
                    className="underline-offset-2 hover:underline"
                  >
                    {pending.orders} {pending.orders === 1 ? 'pedido' : 'pedidos'} com reembolso
                    pendente
                  </Link>
                ) : (
                  'Nada pendente'
                )}
              </span>
            </span>
            <span className="font-medium tabular-nums">{formatMoney(pending.amount)}</span>
          </li>
        </ul>
      </CardContent>
    </Card>
  )
}

function ReceivablesCard({ data }: { data?: FinanceReport }) {
  const r = data?.receivables
  const now = new Date()
  return (
    <Card>
      <CardHeader>
        <CardTitle>A receber</CardTitle>
        <CardDescription>Vendas de qualquer data com o dinheiro ainda a liberar.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!r ? (
          <Skeleton className="h-24 w-full" />
        ) : r.days.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-success/15 text-success">
              <HandCoins className="size-5" aria-hidden />
            </span>
            <p className="text-sm text-muted-foreground">Nada a liberar no momento.</p>
          </div>
        ) : (
          <>
            <div>
              <p className="text-2xl font-semibold tracking-tight tabular-nums">
                {formatMoney(r.total)}
              </p>
              <p className="text-xs text-muted-foreground">
                {r.orders} {r.orders === 1 ? 'venda' : 'vendas'}
              </p>
            </div>
            <ul className="-mx-2 max-h-72 divide-y divide-border/60 overflow-y-auto">
              {r.days.map((d) => (
                <li key={d.date} className="flex items-center gap-3 px-2 py-2.5">
                  <CalendarClock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm first-letter:uppercase">
                      {longDate.format(dayDate(d.date))}
                    </span>
                    <span
                      className={cn(
                        'block text-xs',
                        d.late ? 'text-warning-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {d.late
                        ? 'Atrasado, aguardando o canal'
                        : releaseIn(`${d.date}T15:00:00Z`, now)}{' '}
                      · {d.orders} {d.orders === 1 ? 'venda' : 'vendas'}
                    </span>
                  </span>
                  <span className="text-sm font-medium tabular-nums">{formatMoney(d.amount)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  )
}

function Release({ entry }: { entry: FinanceEntry }) {
  if (!entry.releaseDate) return <span className="text-muted-foreground">Aguardando</span>
  if (entry.released) {
    return (
      <Badge variant="outline" className="border-success font-normal text-success">
        Liberado
      </Badge>
    )
  }
  return (
    <span className="whitespace-nowrap">
      {date.format(new Date(entry.releaseDate))}
      <ReleaseHint date={entry.releaseDate} />
    </span>
  )
}

function ReleaseHint({ date: at }: { date: string }) {
  const hint = releaseIn(at, new Date())
  return (
    <span
      className={cn(
        'block text-xs',
        hint === 'Atrasado' ? 'text-warning-foreground' : 'text-muted-foreground',
      )}
    >
      {hint === 'Atrasado' ? 'Atrasado, aguardando o canal' : hint}
    </span>
  )
}

function Statement({
  data,
  stale,
  onPageChange,
}: {
  data?: FinanceReport
  stale: boolean
  onPageChange: (page: number) => void
}) {
  const navigate = useNavigate()
  if (!data) return <Skeleton className="h-64 w-full" />
  const { items, total, page, pageSize } = data.entries
  if (total === 0) {
    return (
      <EmptyState icon={Wallet} title="Nenhuma venda paga no período">
        As vendas aparecem aqui quando o pagamento é confirmado.{' '}
        <Link to="/pedidos" className="underline underline-offset-4">
          Ver pedidos
        </Link>
      </EmptyState>
    )
  }
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold tracking-tight">Extrato por venda</h2>
      <Card className={cn('transition-opacity', stale && 'opacity-60')}>
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Pedido</TableHead>
                <TableHead className="hidden md:table-cell">Canal</TableHead>
                <TableHead className="hidden lg:table-cell">Pago em</TableHead>
                <TableHead className="text-right">Vendido</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Tarifas</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Frete</TableHead>
                <TableHead className="text-right">Líquido</TableHead>
                <TableHead className="hidden text-right xl:table-cell">Margem</TableHead>
                <TableHead className="pr-6">Liberação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((e) => (
                <TableRow
                  key={e.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/pedidos/${e.id}`)}
                >
                  <TableCell className="pl-6">
                    <Link
                      to={`/pedidos/${e.id}`}
                      className="font-semibold tabular-nums"
                      onClick={(ev) => ev.stopPropagation()}
                    >
                      #{e.number}
                    </Link>
                    <span className="block max-w-48 truncate text-xs text-muted-foreground">
                      {e.customerName}
                    </span>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <ChannelName channel={e.channel} />
                    {e.paymentMethod && (
                      <span className="block text-xs text-muted-foreground">
                        {PAYMENT_METHOD_LABELS[e.paymentMethod]}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">
                    {e.paidAt ? date.format(new Date(e.paidAt)) : '—'}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(e.gross)}</TableCell>
                  <TableCell className="hidden text-right text-muted-foreground tabular-nums sm:table-cell">
                    {formatMoney(-feesOf(e))}
                  </TableCell>
                  <TableCell className="hidden text-right text-muted-foreground tabular-nums sm:table-cell">
                    {formatMoney(-e.shipping)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatMoney(e.net)}
                    {e.refunded > 0 && <RefundedLine amount={e.refunded} />}
                    {e.estimated && (
                      <span className="block text-xs font-normal text-muted-foreground">
                        estimado
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-right font-medium tabular-nums xl:table-cell">
                    <Margin net={e.net} cost={e.cost} missing={e.costMissing} />
                  </TableCell>
                  <TableCell className="pr-6">
                    <Release entry={e} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <ListFooter
        summary={
          <>
            {total} {total === 1 ? 'venda' : 'vendas'}
          </>
        }
        page={page}
        totalPages={Math.max(1, Math.ceil(total / pageSize))}
        onPageChange={onPageChange}
      />
    </div>
  )
}
