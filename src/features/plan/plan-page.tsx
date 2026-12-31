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
  type UsageMeter,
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
          <PlansCard data={query.data} />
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
            {sub && cycle
              ? `${formatMoney(sub.amount)} ${cyclePeriodText(cycle)}`
              : `${formatMoney(data.plan.monthlyPrice)} por mês`}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {sub && cycle && (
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
          {sub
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
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível mudar o plano.'),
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
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={change.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={change.isPending}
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
  const users = data.meters.find((m) => m.id === 'users')?.used ?? null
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
      {users !== null && users > plan.limits.users && (
        <p>
          A empresa tem {users} usuários ativos e o plano {plan.name} permite {plan.limits.users}.
          Quem já tem acesso continua entrando, mas não dá para convidar mais ninguém.
        </p>
      )}
      {!plan.limits.bling && <p>O plano {plan.name} não tem a integração com o Bling.</p>}
      {plan.limits.accountsPerChannel !== null && (
        <p>
          Permite {plan.limits.accountsPerChannel}{' '}
          {plan.limits.accountsPerChannel === 1 ? 'conta' : 'contas'} por canal de venda. As que já
          estão conectadas continuam funcionando.
        </p>
      )}
    </>
  )
}
