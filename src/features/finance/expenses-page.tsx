import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  LoaderCircle,
  MoreHorizontal,
  Paperclip,
  Plus,
  Receipt,
  Repeat,
  type LucideIcon,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { EmptyState } from '@/components/empty-state'
import { ListFooter } from '@/components/list-footer'
import { PageHeader } from '@/components/page-header'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Card, CardContent } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
import { PAYMENT_METHOD_LABELS } from '@/features/orders/payment'
import { ExpenseDialog, PayExpenseDialog } from './expense-dialogs'
import {
  ATTACHMENT_ACCEPT,
  CATEGORY_LABELS,
  dayLabel,
  downloadBase64,
  fileSizeLabel,
  isMonth,
  monthLabel,
  monthRange,
  prepareAttachment,
  shiftMonth,
  SITUATION_LABELS,
  SITUATION_TONES,
} from './expenses'
import {
  EXPENSE_CATEGORIES,
  expenseKeys,
  expensesApi,
  type Expense,
  type ExpenseCategory,
  type ExpenseList,
  type ExpenseStatusFilter,
} from './expenses-api'
import { brazilDay, downloadText } from './finance'
import { FinanceNav } from './finance-nav'

const PAGE_SIZE = 20
const ALL = 'todas'
const STATUS_LABELS: Record<ExpenseStatusFilter, string> = {
  open: 'A pagar',
  paid: 'Pagas',
  overdue: 'Vencidas (todos os meses)',
}

/** /financeiro/contas-a-pagar: despesas com vencimento, baixa e comprovante. */
export function ExpensesPage() {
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
  return <Expenses />
}

function Expenses() {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const currentMonth = brazilDay(new Date()).slice(0, 7)
  const monthParam = params.get('mes')
  const month = isMonth(monthParam) ? monthParam : currentMonth
  const statusParam = params.get('situacao') as ExpenseStatusFilter | null
  const status = statusParam && statusParam in STATUS_LABELS ? statusParam : undefined
  const categoryParam = params.get('categoria') as ExpenseCategory | null
  const category =
    categoryParam && EXPENSE_CATEGORIES.includes(categoryParam) ? categoryParam : undefined
  const page = Math.max(1, Number(params.get('pagina')) || 1)

  const range = monthRange(month)
  const q = { ...range, status, category, page, pageSize: PAGE_SIZE }
  const query = useQuery({
    queryKey: expenseKeys.list(q),
    queryFn: ({ signal }) => expensesApi.list(q, signal),
    placeholderData: keepPreviousData,
  })
  const data = query.data

  const [editing, setEditing] = useState<{ expense: Expense | null } | null>(null)
  const [paying, setPaying] = useState<Expense | null>(null)
  const [deleting, setDeleting] = useState<Expense | null>(null)
  const [exporting, setExporting] = useState(false)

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

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: expenseKeys.all })
  }

  async function exportCsv() {
    setExporting(true)
    try {
      downloadText(await expensesApi.export({ ...range, status, category }))
      toast.success('Contas exportadas')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível exportar as contas')
    } finally {
      setExporting(false)
    }
  }

  async function remove(expense: Expense) {
    try {
      await expensesApi.remove(expense.id)
      await refresh()
      toast.success('Conta excluída')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível excluir a conta')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financeiro"
        description="Contas do negócio: o que vence, o que já foi pago e o que está atrasado."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => void exportCsv()}
              disabled={exporting || !data || data.total === 0}
            >
              {exporting ? <LoaderCircle className="animate-spin" /> : <Download />}
              Exportar
            </Button>
            <Button onClick={() => setEditing({ expense: null })}>
              <Plus />
              Nova conta
            </Button>
          </>
        }
      />
      <FinanceNav />

      <div className="flex flex-wrap items-end gap-2">
        <div className="grid gap-1">
          <span className="text-xs text-muted-foreground">Vencimento</span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              aria-label="Mês anterior"
              disabled={status === 'overdue'}
              onClick={() => update({ mes: shiftMonth(month, -1) })}
            >
              <ChevronLeft />
            </Button>
            <span
              className={cn(
                'w-44 text-center text-sm font-medium',
                status === 'overdue' && 'text-muted-foreground',
              )}
              aria-live="polite"
            >
              {status === 'overdue' ? 'Todos os meses' : monthLabel(month)}
            </span>
            <Button
              variant="outline"
              size="icon"
              aria-label="Próximo mês"
              disabled={status === 'overdue'}
              onClick={() => update({ mes: shiftMonth(month, 1) })}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="expenses-status" className="text-xs text-muted-foreground">
            Situação
          </Label>
          <Select
            value={status ?? ALL}
            onValueChange={(v) => update({ situacao: v === ALL ? null : v })}
          >
            <SelectTrigger id="expenses-status" className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas</SelectItem>
              {(Object.keys(STATUS_LABELS) as ExpenseStatusFilter[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="expenses-category" className="text-xs text-muted-foreground">
            Categoria
          </Label>
          <Select
            value={category ?? ALL}
            onValueChange={(v) => update({ categoria: v === ALL ? null : v })}
          >
            <SelectTrigger id="expenses-category" className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas as categorias</SelectItem>
              {EXPENSE_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {CATEGORY_LABELS[c]}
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
              : 'Não foi possível carregar as contas.'}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Tiles
            data={data}
            overdueActive={status === 'overdue'}
            onOverdue={() => update({ situacao: status === 'overdue' ? null : 'overdue' })}
          />
          <ExpensesTable
            data={data}
            stale={query.isPlaceholderData}
            filtered={!!status || !!category}
            onPageChange={(p) => update({ pagina: String(p) })}
            onCreate={() => setEditing({ expense: null })}
            onEdit={(e) => setEditing({ expense: e })}
            onPay={setPaying}
            onDelete={setDeleting}
            onChanged={refresh}
          />
        </>
      )}

      <ExpenseDialog
        open={!!editing}
        expense={editing?.expense ?? null}
        onClose={() => setEditing(null)}
      />
      <PayExpenseDialog expense={paying} onClose={() => setPaying(null)} />
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir "{deleting?.description}"?</AlertDialogTitle>
            <AlertDialogDescription>
              A conta e o comprovante dela são apagados.
              {deleting?.recurrence === 'monthly' &&
                ' As próximas da série continuam; para parar a repetição, edite a conta e desligue "Repete todo mês".'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleting) void remove(deleting)
                setDeleting(null)
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/* ------------------------------------------------------------------ */

function Tiles({
  data,
  overdueActive,
  onOverdue,
}: {
  data?: ExpenseList
  overdueActive: boolean
  onOverdue: () => void
}) {
  const s = data?.summary
  const count = (n: number) => `${n} ${n === 1 ? 'conta' : 'contas'}`
  const tiles: Array<{
    label: string
    icon: LucideIcon
    accent: string
    value?: string
    hint?: string
  }> = [
    {
      label: 'Total do mês',
      icon: Receipt,
      accent: 'bg-sky/15 text-sky',
      value: s && formatMoney(s.total.amount),
      hint: s && count(s.total.count),
    },
    {
      label: 'Pago',
      icon: CheckCircle2,
      accent: 'bg-mark/15 text-mark',
      value: s && formatMoney(s.paid.amount),
      hint: s && count(s.paid.count),
    },
    {
      label: 'A pagar',
      icon: CalendarClock,
      accent: 'bg-warning/15 text-warning',
      value: s && formatMoney(s.open.amount),
      hint: s && count(s.open.count),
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
              <Skeleton className="h-8 w-32" />
            ) : (
              <p className="text-2xl font-semibold tabular-nums">{value}</p>
            )}
            <p className="text-xs text-muted-foreground">{hint ?? ' '}</p>
          </CardContent>
        </Card>
      ))}
      <Card
        className={cn(
          s && s.overdue.count > 0 && 'border-destructive/40',
          overdueActive && 'ring-2 ring-destructive/40',
        )}
      >
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">Vencidas</p>
            <span className="flex size-9 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <AlertTriangle className="size-4.5" aria-hidden />
            </span>
          </div>
          {s === undefined ? (
            <Skeleton className="h-8 w-32" />
          ) : (
            <p
              className={cn(
                'text-2xl font-semibold tabular-nums',
                s.overdue.count > 0 && 'text-destructive',
              )}
            >
              {formatMoney(s.overdue.amount)}
            </p>
          )}
          {s && s.overdue.count > 0 ? (
            <button
              type="button"
              className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
              onClick={onOverdue}
            >
              {overdueActive ? 'Voltar ao mês' : `Ver ${count(s.overdue.count)} (todos os meses)`}
            </button>
          ) : (
            <p className="text-xs text-muted-foreground">{s ? 'Nenhuma em atraso' : ' '}</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function SituationBadge({ expense }: { expense: Expense }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        SITUATION_TONES[expense.situation],
      )}
    >
      {SITUATION_LABELS[expense.situation]}
    </span>
  )
}

function ExpensesTable({
  data,
  stale,
  filtered,
  onPageChange,
  onCreate,
  onEdit,
  onPay,
  onDelete,
  onChanged,
}: {
  data?: ExpenseList
  stale: boolean
  filtered: boolean
  onPageChange: (page: number) => void
  onCreate: () => void
  onEdit: (e: Expense) => void
  onPay: (e: Expense) => void
  onDelete: (e: Expense) => void
  onChanged: () => Promise<void>
}) {
  if (!data) return <Skeleton className="h-64 w-full" />
  if (data.total === 0) {
    return filtered ? (
      <EmptyState icon={Receipt} title="Nenhuma conta com esses filtros" />
    ) : (
      <EmptyState
        icon={Receipt}
        title="Nenhuma conta com vencimento neste mês"
        actions={
          <Button onClick={onCreate}>
            <Plus />
            Nova conta
          </Button>
        }
      >
        Cadastre boletos, impostos, aluguel e fornecedores para ver o que vence e o que já foi pago.
      </EmptyState>
    )
  }
  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize))
  return (
    <div className="space-y-3">
      <Card className={cn('py-0 transition-opacity', stale && 'opacity-60')}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">Vencimento</TableHead>
              <TableHead>Conta</TableHead>
              <TableHead className="hidden md:table-cell">Categoria</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead className="w-12 pr-6">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((e) => (
              <ExpenseRow
                key={e.id}
                expense={e}
                onEdit={onEdit}
                onPay={onPay}
                onDelete={onDelete}
                onChanged={onChanged}
              />
            ))}
          </TableBody>
        </Table>
      </Card>
      <ListFooter
        summary={
          <>
            {data.total} {data.total === 1 ? 'conta' : 'contas'}
          </>
        }
        page={data.page}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </div>
  )
}

function ExpenseRow({
  expense: e,
  onEdit,
  onPay,
  onDelete,
  onChanged,
}: {
  expense: Expense
  onEdit: (e: Expense) => void
  onPay: (e: Expense) => void
  onDelete: (e: Expense) => void
  onChanged: () => Promise<void>
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<unknown>, success: string, failure: string) {
    setBusy(true)
    try {
      await action()
      await onChanged()
      toast.success(success)
    } catch (err) {
      toast.error(err instanceof ApiError || err instanceof Error ? err.message : failure)
    } finally {
      setBusy(false)
    }
  }

  async function attach(file: File) {
    await run(
      async () => expensesApi.putAttachment(e.id, await prepareAttachment(file)),
      'Comprovante anexado',
      'Não foi possível anexar o comprovante',
    )
  }

  async function download() {
    setBusy(true)
    try {
      downloadBase64(await expensesApi.getAttachment(e.id))
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível baixar o comprovante')
    } finally {
      setBusy(false)
    }
  }

  const paid = e.paidAt !== null
  return (
    <TableRow>
      <TableCell className="pl-6 tabular-nums">{dayLabel(e.dueDate)}</TableCell>
      <TableCell className="max-w-72">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-medium">{e.description}</span>
          {e.recurrence === 'monthly' && (
            <Repeat className="size-3.5 shrink-0 text-muted-foreground" aria-label="Mensal" />
          )}
          {e.attachment && (
            <Paperclip
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-label="Com comprovante"
            />
          )}
        </span>
        {(e.supplier || e.paymentMethod) && (
          <span className="block truncate text-xs text-muted-foreground">
            {[e.supplier, e.paymentMethod && PAYMENT_METHOD_LABELS[e.paymentMethod]]
              .filter(Boolean)
              .join(' · ')}
          </span>
        )}
      </TableCell>
      <TableCell className="hidden text-muted-foreground md:table-cell">
        {CATEGORY_LABELS[e.category]}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatMoney(e.amount)}
        {paid && e.paidAmount !== null && e.paidAmount !== e.amount && (
          <span className="block text-xs text-muted-foreground">
            pago {formatMoney(e.paidAmount)}
          </span>
        )}
      </TableCell>
      <TableCell>
        <SituationBadge expense={e} />
        {paid && e.paidAt && (
          <span className="block text-xs text-muted-foreground">em {dayLabel(e.paidAt)}</span>
        )}
      </TableCell>
      <TableCell className="pr-6">
        <input
          ref={fileInput}
          type="file"
          accept={ATTACHMENT_ACCEPT}
          className="hidden"
          onChange={(ev) => {
            const file = ev.target.files?.[0]
            ev.target.value = ''
            if (file) void attach(file)
          }}
        />
        <div className="flex items-center justify-end gap-1">
          {!paid && (
            <Button size="sm" variant="outline" onClick={() => onPay(e)} disabled={busy}>
              Dar baixa
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" aria-label="Mais ações" disabled={busy}>
                {busy ? <LoaderCircle className="animate-spin" /> : <MoreHorizontal />}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => onEdit(e)}>Editar</DropdownMenuItem>
              {paid && (
                <DropdownMenuItem
                  onSelect={() =>
                    void run(
                      () => expensesApi.unpay(e.id),
                      'Baixa desfeita',
                      'Não foi possível desfazer a baixa',
                    )
                  }
                >
                  Desfazer baixa
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              {e.attachment ? (
                <>
                  <DropdownMenuItem onSelect={() => void download()}>
                    Baixar comprovante ({fileSizeLabel(e.attachment.size)})
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
                    Trocar comprovante
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() =>
                      void run(
                        () => expensesApi.deleteAttachment(e.id),
                        'Comprovante removido',
                        'Não foi possível remover o comprovante',
                      )
                    }
                  >
                    Remover comprovante
                  </DropdownMenuItem>
                </>
              ) : (
                <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
                  Anexar comprovante (PDF ou foto)
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => onDelete(e)}>
                Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TableCell>
    </TableRow>
  )
}
