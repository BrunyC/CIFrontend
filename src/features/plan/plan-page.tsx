import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, CircleAlert, Clock, LoaderCircle, Minus, Repeat, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { authApi } from '@/features/auth/auth-api'
import { useAuth } from '@/features/auth/use-auth'
import { ApiError, refreshAccessToken } from '@/lib/api'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { PLAN_SALES_CHANNELS } from './catalog'
import { CycleSelector } from './cycle-selector'
import { bytesLabel, cyclePeriodText, cyclePrice, METER_LABELS, meterText, trialText } from './plan'
import {
  planApi,
  planKeys,
  type BillingCycle,
  type BillingCycleDefinition,
  type CompanyPlan,
  type PlanDefinition,
  type UsageLevel,
  type UsageChargeItem,
  type UsageMeter,
  PLAN_LIMIT_EXCEEDED,
  type PlanChangeBlocker,
} from './plan-api'

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })

/** Plano escolhido na tabela, à espera da confirmação. */
interface PlanChoice {
  plan: PlanDefinition
  cycle: BillingCycleDefinition
}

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

/** /plano: plano da empresa, teste grátis, uso do mês, comparação e troca de plano. */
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
          {/* Plano com cobrança pelo uso é combinado com o suporte: sem tabela de troca. */}
          {!query.data.plan.usagePricing && <PlansCard data={query.data} />}
        </>
      )}
    </div>
  )
}

function CurrentPlanCard({ data }: { data: CompanyPlan }) {
  const trial = trialText(data.trial)
  const sub = data.subscription
  const cycle = sub ? data.cycles.find((c) => c.id === sub.cycle) : undefined
  const expired = !sub && !data.trial.active
  const usageBased = !!data.plan.usagePricing
  if (expired) {
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertTitle>O teste grátis terminou</AlertTitle>
        <AlertDescription>
          <p>
            Para voltar a usar a plataforma, escolha um plano abaixo: ele vale na hora. Seus dados
            continuam guardados.
          </p>
          <p>
            Se preferir não continuar, encerre a conta em{' '}
            <Link to="/empresa" className="font-medium underline underline-offset-4">
              Dados da empresa
            </Link>
            .
          </p>
        </AlertDescription>
      </Alert>
    )
  }
  return (
    <Card>
      <CardHeader>
        <CardDescription>{sub ? 'Seu plano' : 'Teste grátis do plano'}</CardDescription>
        <CardTitle className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-2xl">
          {data.plan.name}
          <span className="text-base font-normal text-muted-foreground">
            {usageBased
              ? 'Cobrança pelo uso'
              : sub && cycle
                ? `${formatMoney(sub.amount)} ${cyclePeriodText(cycle)}`
                : `${formatMoney(data.plan.monthlyPrice)} por mês`}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {sub && cycle && !usageBased && (
          <p className="flex items-center gap-2 text-sm">
            <Repeat className="size-4 shrink-0" aria-hidden />
            Assinatura {cycle.name.toLowerCase()}, renova em {DATE.format(new Date(sub.renewsAt))}.
          </p>
        )}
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
          {usageBased
            ? 'Sem limites de pedidos, notas, usuários, contas ou armazenamento, com personalização sob medida. Você paga só o que usar no mês, a preço de custo. Para mudar de plano, use "Falar com o suporte" no menu do usuário.'
            : sub
              ? 'Você pode trocar de plano ou de período quando quiser, na tabela abaixo. Por enquanto a assinatura vale sem cobrança; o pagamento pelo sistema chega em breve.'
              : 'Assine qualquer plano na tabela abaixo: o teste termina na hora e passa a valer o plano escolhido. Por enquanto a assinatura vale sem cobrança.'}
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
        {data.usageCharges && <UsageChargesTable charges={data.usageCharges} />}
        {count > 0 && (
          <Alert>
            <CircleAlert />
            <AlertDescription>
              {count} NF-e além da cota neste mês: {formatMoney(amount)} na próxima mensalidade.
            </AlertDescription>
          </Alert>
        )}
        <p className="text-xs text-muted-foreground">
          {data.usageCharges
            ? 'O valor fecha no último dia do mês e é cobrado no mês seguinte. Os XML fiscais não contam no armazenamento.'
            : `A emissão de notas nunca é bloqueada: cada NF-e além da cota custa ${formatMoney(data.plan.invoiceOveragePrice)} e entra na mensalidade seguinte. Os XML fiscais não contam no armazenamento.`}
        </p>
      </CardContent>
    </Card>
  )
}

const CHARGE_LABELS: Record<UsageChargeItem['id'], { label: string; unit: string }> = {
  invoices: { label: 'NF-e autorizadas', unit: 'por nota' },
  orders: { label: 'Pedidos', unit: 'por pedido' },
  storage: { label: 'Fotos e anexos (GB)', unit: 'por GB' },
}

/** Cobrança pelo uso do mês até agora: quantidade × preço de custo. */
function UsageChargesTable({ charges }: { charges: NonNullable<CompanyPlan['usageCharges']> }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <caption className="sr-only">Cobrança pelo uso neste mês</caption>
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Item
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Quantidade
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium max-sm:hidden">
              Preço
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Valor
            </th>
          </tr>
        </thead>
        <tbody>
          {charges.items.map((item) => (
            <tr key={item.id} className="border-t">
              <th scope="row" className="px-3 py-2 text-left font-normal">
                {CHARGE_LABELS[item.id].label}
                <span className="block text-xs text-muted-foreground sm:hidden">
                  {formatMoney(item.unitPrice)} {CHARGE_LABELS[item.id].unit}
                </span>
              </th>
              <td className="px-3 py-2 text-right tabular-nums">
                {item.quantity.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}
              </td>
              <td className="px-3 py-2 text-right whitespace-nowrap text-muted-foreground tabular-nums max-sm:hidden">
                {formatMoney(item.unitPrice)} {CHARGE_LABELS[item.id].unit}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">{formatMoney(item.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t font-medium">
            <th scope="row" colSpan={2} className="px-3 py-2 text-left">
              Total do mês até agora
            </th>
            <td className="max-sm:hidden" />
            <td className="px-3 py-2 text-right tabular-nums">
              {charges.total === null ? 'Contagem incompleta' : formatMoney(charges.total)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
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
      {meter.limit !== null && (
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
      )}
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

type Row = {
  label: string
  value: (p: PlanDefinition, cycle: BillingCycleDefinition) => ReactNode
  /** Só nos períodos de mais de um mês. */
  multiMonth?: boolean
}

const ROWS: Row[] = [
  {
    label: 'Por mês',
    value: (p, c) => {
      const { monthly } = cyclePrice(p, c)
      return (
        <span className="font-medium text-foreground">
          {formatMoney(monthly)}
          {monthly < p.monthlyPrice && (
            <span className="block text-xs font-normal text-muted-foreground line-through">
              {formatMoney(p.monthlyPrice)}
            </span>
          )}
        </span>
      )
    },
  },
  {
    label: 'Total do período',
    multiMonth: true,
    value: (p, c) => `${formatMoney(cyclePrice(p, c).total)} ${cyclePeriodText(c)}`,
  },
  { label: 'Canais de venda', value: () => PLAN_SALES_CHANNELS },
  { label: 'Pedidos por mês', value: (p) => p.limits.orders.toLocaleString('pt-BR') },
  { label: 'NF-e inclusas por mês', value: (p) => p.limits.invoices.toLocaleString('pt-BR') },
  { label: 'NF-e além da cota', value: (p) => formatMoney(p.invoiceOveragePrice) },
  {
    label: 'Contas por canal',
    value: (p) =>
      p.limits.accountsPerChannel === null ? 'Ilimitadas' : p.limits.accountsPerChannel,
  },
  { label: 'Usuários', value: (p) => p.limits.users },
  { label: 'Fotos e anexos', value: (p) => bytesLabel(p.limits.storageBytes) },
  { label: 'Suporte', value: (p) => p.support },
  // Itens que nem todo plano tem ficam por último.
  {
    label: 'Bling (ERP)',
    value: (p) =>
      p.limits.bling ? (
        <Check className="mx-auto size-4 text-success" aria-label="Sim" />
      ) : (
        <Minus className="mx-auto size-4 text-muted-foreground" aria-label="Não" />
      ),
  },
  {
    label: 'Personalização sob medida',
    value: (p) =>
      p.limits.customization ? (
        <Check className="mx-auto size-4 text-success" aria-label="Sim" />
      ) : (
        <Minus className="mx-auto size-4 text-muted-foreground" aria-label="Não" />
      ),
  },
]

function PlansCard({ data }: { data: CompanyPlan }) {
  const { me, updateMe } = useAuth()
  const queryClient = useQueryClient()
  const sub = data.subscription
  const [cycleId, setCycleId] = useState<BillingCycle>(sub?.cycle ?? 'mensal')
  const cycle = data.cycles.find((c) => c.id === cycleId) ?? data.cycles[0]
  const [choice, setChoice] = useState<PlanChoice | null>(null)
  const canChange = me?.user.role === 'owner' || me?.user.role === 'admin'

  // Confere o uso contra o plano escolhido assim que a confirmação abre.
  const check = useQuery({
    queryKey: planKeys.check(choice?.plan.id ?? 'iniciante'),
    queryFn: () => planApi.check(choice!.plan.id),
    enabled: !!choice,
    staleTime: 0,
    gcTime: 0,
  })
  const blockers = choice ? (check.data?.blockers ?? []) : []

  const change = useMutation({
    mutationFn: (c: PlanChoice) => planApi.change({ plan: c.plan.id, cycle: c.cycle.id }),
    onSuccess: async (updated, c) => {
      queryClient.setQueryData(planKeys.current, updated)
      // O token novo vem sem a data do teste (o gateway libera tudo de novo).
      await refreshAccessToken().catch(() => null)
      updateMe(await authApi.me())
      void queryClient.invalidateQueries()
      setChoice(null)
      toast.success(`Plano ${c.plan.name} (${c.cycle.name.toLowerCase()}) ativado.`)
    },
    onError: (err) => {
      // O uso mudou entre a conferência e a confirmação: mostra a lista nova.
      if (
        err instanceof ApiError &&
        (err.body as { code?: string } | null)?.code === PLAN_LIMIT_EXCEEDED
      ) {
        void check.refetch()
        return
      }
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível mudar o plano.')
    },
  })

  if (!cycle) return null
  const rows = ROWS.filter((r) => !r.multiMonth || cycle.months > 1)
  const isCurrent = (p: PlanDefinition) => !!sub && p.id === data.plan.id && sub.cycle === cycle.id

  return (
    <Card>
      <CardHeader className="gap-3">
        <CardTitle>Planos</CardTitle>
        <CardDescription>
          Todos os planos têm catálogo, estoque, anúncios, pedidos, nota fiscal, financeiro,
          mensagens e treinamento para emissão de notas e configuração. No Avançado, a plataforma
          ganha recursos feitos sob medida para a sua operação. Nos períodos trimestral, semestral e
          anual o valor é pago de uma vez, com desconto.
        </CardDescription>
        <CycleSelector cycles={data.cycles} value={cycle.id} onChange={setCycleId} />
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
                    <span className="block text-xs font-normal">
                      {sub ? 'Seu plano' : 'Plano do teste'}
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((row) => (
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
                    {row.value(p, cycle)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {canChange && (
            <tfoot>
              <tr className="border-t">
                <td />
                {data.plans.map((p) => (
                  <td
                    key={p.id}
                    className={cn('px-3 pt-4 text-center', p.id === data.plan.id && 'bg-mark/5')}
                  >
                    {isCurrent(p) ? (
                      <Button variant="outline" size="sm" disabled>
                        <Check />
                        Plano atual
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant={sub ? 'outline' : 'default'}
                        onClick={() => setChoice({ plan: p, cycle })}
                      >
                        {sub ? 'Mudar para este' : 'Assinar'}
                      </Button>
                    )}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
        {!canChange && (
          <p className="mt-4 text-sm text-muted-foreground">
            Só o proprietário e os administradores assinam ou trocam o plano.
          </p>
        )}
      </CardContent>

      <AlertDialog
        open={!!choice}
        onOpenChange={(open) => !open && !change.isPending && setChoice(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {sub ? 'Mudar para o plano' : 'Assinar o plano'} {choice?.plan.name}?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                {choice && <ChoiceSummary choice={choice} data={data} />}
                {choice && check.isPending && (
                  <p className="flex items-center gap-2">
                    <LoaderCircle className="size-4 animate-spin" aria-hidden />
                    Conferindo o uso atual da empresa…
                  </p>
                )}
                {blockers.length > 0 && <ChangeBlockers blockers={blockers} />}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={change.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={change.isPending || check.isPending || blockers.length > 0}
              onClick={(e) => {
                e.preventDefault()
                if (choice) change.mutate(choice)
              }}
            >
              {change.isPending && <LoaderCircle className="animate-spin" />}
              {sub ? 'Mudar de plano' : 'Assinar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

/** Resumo da escolha na confirmação: valor, o que muda e o que passa do limite. */
function ChoiceSummary({ choice, data }: { choice: PlanChoice; data: CompanyPlan }) {
  const { plan, cycle } = choice
  const { monthly, total } = cyclePrice(plan, cycle)
  return (
    <>
      <p>
        <strong className="text-foreground">
          {formatMoney(total)} {cyclePeriodText(cycle)}
        </strong>
        {cycle.months > 1 &&
          ` (${formatMoney(monthly)} por mês, ${cycle.discountPercent}% de desconto)`}
        .
      </p>
      <p>
        {data.subscription
          ? 'O plano novo vale na hora e o período recomeça hoje.'
          : 'O teste grátis termina agora e passa a valer o plano escolhido.'}{' '}
        Por enquanto não há cobrança: o pagamento pelo sistema chega em breve.
      </p>
    </>
  )
}

const BLOCKER_LINKS: Record<PlanChangeBlocker['kind'], { to: string; label: string }> = {
  users: { to: '/usuarios', label: 'Abrir Usuários' },
  mercadolivre: { to: '/integracoes', label: 'Abrir Integrações' },
  nuvemshop: { to: '/integracoes', label: 'Abrir Integrações' },
  bling: { to: '/integracoes', label: 'Abrir Integrações' },
}

/** O que passa do limite do plano escolhido: a troca só libera depois do ajuste. */
function ChangeBlockers({ blockers }: { blockers: PlanChangeBlocker[] }) {
  return (
    <Alert variant="destructive" className="text-left">
      <CircleAlert />
      <AlertTitle>Antes de mudar, ajuste o uso da empresa</AlertTitle>
      <AlertDescription>
        <ul className="mt-1 list-disc space-y-1.5 pl-4">
          {blockers.map((b) => (
            <li key={b.kind}>
              {b.message}{' '}
              <Link to={BLOCKER_LINKS[b.kind].to} className="font-medium underline">
                {BLOCKER_LINKS[b.kind].label}
              </Link>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  )
}
