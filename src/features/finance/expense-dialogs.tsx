import { useQueryClient } from '@tanstack/react-query'
import { LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { MoneyInput } from '@/components/money-input'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { centsToInput, formatMoney, parseMoneyInput } from '@/lib/money'
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type PaymentMethod,
} from '@/features/orders/payment'
import { brazilDay } from './finance'
import {
  CATEGORY_LABELS,
  dayLabel,
  expenseFromForm,
  type ExpenseForm,
  type ExpenseFormErrors,
} from './expenses'
import { EXPENSE_CATEGORIES, expenseKeys, expensesApi, type Expense } from './expenses-api'

const NONE = 'nenhuma'

function formOf(expense: Expense | null): ExpenseForm {
  return {
    description: expense?.description ?? '',
    category: expense?.category ?? '',
    amount: centsToInput(expense?.amount),
    dueDate: expense?.dueDate ?? '',
    paymentMethod: expense?.paymentMethod ?? '',
    supplier: expense?.supplier ?? '',
    notes: expense?.notes ?? '',
    recurrence: expense?.recurrence ?? 'none',
  }
}

/**
 * Cadastro (expense null) ou edição de uma conta. `open` controla o diálogo;
 * o formulário recomeça a cada abertura.
 */
export function ExpenseDialog({
  open,
  expense,
  onClose,
}: {
  open: boolean
  expense: Expense | null
  onClose: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {open && (
          <ExpenseFormBody key={expense?.id ?? 'nova'} expense={expense} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function ExpenseFormBody({ expense, onClose }: { expense: Expense | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<ExpenseForm>(() => formOf(expense))
  const [errors, setErrors] = useState<ExpenseFormErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function set<K extends keyof ExpenseForm>(key: K, value: ExpenseForm[K]) {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
    setServerError(null)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const result = expenseFromForm(form)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setSaving(true)
    try {
      if (expense) await expensesApi.update(expense.id, result.value)
      else await expensesApi.create(result.value)
      await queryClient.invalidateQueries({ queryKey: expenseKeys.all })
      toast.success(expense ? 'Conta atualizada' : 'Conta cadastrada')
      onClose()
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Não foi possível salvar a conta.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>{expense ? 'Editar conta' : 'Nova conta a pagar'}</DialogTitle>
        <DialogDescription>
          {expense
            ? 'A mudança vale só para esta conta.'
            : 'Boleto, fornecedor, imposto, aluguel ou qualquer gasto do negócio.'}
        </DialogDescription>
      </DialogHeader>

      <FieldGroup className="gap-4">
        <Field data-invalid={!!errors.description}>
          <FieldLabel htmlFor="expense-description">Descrição</FieldLabel>
          <Input
            id="expense-description"
            autoFocus
            maxLength={120}
            placeholder="Ex.: Aluguel da sala"
            value={form.description}
            aria-invalid={!!errors.description}
            onChange={(e) => set('description', e.target.value)}
          />
          {errors.description && <FieldError>{errors.description}</FieldError>}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.category}>
            <FieldLabel htmlFor="expense-category">Categoria</FieldLabel>
            <Select
              value={form.category || undefined}
              onValueChange={(v) => set('category', v as ExpenseForm['category'])}
            >
              <SelectTrigger id="expense-category" aria-invalid={!!errors.category}>
                <SelectValue placeholder="Escolha" />
              </SelectTrigger>
              <SelectContent>
                {EXPENSE_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.category && <FieldError>{errors.category}</FieldError>}
          </Field>

          <Field data-invalid={!!errors.amount}>
            <FieldLabel htmlFor="expense-amount">Valor</FieldLabel>
            <MoneyInput
              id="expense-amount"
              value={form.amount}
              aria-invalid={!!errors.amount}
              onChange={(e) => set('amount', e.target.value)}
            />
            {errors.amount && <FieldError>{errors.amount}</FieldError>}
          </Field>

          <Field data-invalid={!!errors.dueDate}>
            <FieldLabel htmlFor="expense-due">Vencimento</FieldLabel>
            <Input
              id="expense-due"
              type="date"
              value={form.dueDate}
              aria-invalid={!!errors.dueDate}
              onChange={(e) => set('dueDate', e.target.value)}
            />
            {errors.dueDate && <FieldError>{errors.dueDate}</FieldError>}
          </Field>

          <Field>
            <FieldLabel htmlFor="expense-method">Forma de pagamento</FieldLabel>
            <Select
              value={form.paymentMethod || NONE}
              onValueChange={(v) => set('paymentMethod', v === NONE ? '' : (v as PaymentMethod))}
            >
              <SelectTrigger id="expense-method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Não informar</SelectItem>
                {PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor="expense-supplier">Fornecedor (opcional)</FieldLabel>
          <Input
            id="expense-supplier"
            maxLength={120}
            value={form.supplier}
            onChange={(e) => set('supplier', e.target.value)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="expense-notes">Observação (opcional)</FieldLabel>
          <Textarea
            id="expense-notes"
            rows={2}
            maxLength={500}
            value={form.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </Field>

        <Field orientation="horizontal">
          <Switch
            id="expense-monthly"
            checked={form.recurrence === 'monthly'}
            onCheckedChange={(on) => set('recurrence', on ? 'monthly' : 'none')}
          />
          <div className="grid gap-1">
            <FieldLabel htmlFor="expense-monthly">Repete todo mês</FieldLabel>
            <FieldDescription>
              A conta do mês seguinte aparece sozinha quando esta é paga ou vence.
            </FieldDescription>
          </div>
        </Field>
      </FieldGroup>

      {serverError && <p className="text-sm text-destructive">{serverError}</p>}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <LoaderCircle className="animate-spin" />}
          {expense ? 'Salvar' : 'Cadastrar'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Dar baixa: data, valor pago (juros ou desconto) e forma. */
export function PayExpenseDialog({
  expense,
  onClose,
}: {
  expense: Expense | null
  onClose: () => void
}) {
  return (
    <Dialog open={!!expense} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        {expense && <PayFormBody key={expense.id} expense={expense} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

function PayFormBody({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const queryClient = useQueryClient()
  const today = brazilDay(new Date())
  const [paidAt, setPaidAt] = useState(today)
  const [amount, setAmount] = useState(centsToInput(expense.amount))
  const [method, setMethod] = useState<PaymentMethod | ''>(expense.paymentMethod ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const paidAmount = parseMoneyInput(amount)
    if (!paidAmount || paidAmount <= 0) {
      setError('Informe o valor pago')
      return
    }
    if (!paidAt || paidAt > today) {
      setError('A data do pagamento não pode ser no futuro')
      return
    }
    setSaving(true)
    try {
      await expensesApi.pay(expense.id, { paidAt, paidAmount, paymentMethod: method || null })
      await queryClient.invalidateQueries({ queryKey: expenseKeys.all })
      toast.success('Baixa registrada', {
        description:
          expense.recurrence === 'monthly'
            ? 'A conta do mês seguinte já está na lista.'
            : undefined,
      })
      onClose()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível dar baixa.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>Dar baixa</DialogTitle>
        <DialogDescription>
          {expense.description} · {formatMoney(expense.amount)} · vence {dayLabel(expense.dueDate)}
        </DialogDescription>
      </DialogHeader>
      <FieldGroup className="gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="pay-date">Pago em</FieldLabel>
            <Input
              id="pay-date"
              type="date"
              max={today}
              value={paidAt}
              onChange={(e) => {
                setPaidAt(e.target.value)
                setError(null)
              }}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="pay-amount">Valor pago</FieldLabel>
            <MoneyInput
              id="pay-amount"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value)
                setError(null)
              }}
            />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="pay-method">Forma de pagamento</FieldLabel>
          <Select
            value={method || NONE}
            onValueChange={(v) => setMethod(v === NONE ? '' : (v as PaymentMethod))}
          >
            <SelectTrigger id="pay-method">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Não informar</SelectItem>
              {PAYMENT_METHODS.map((m) => (
                <SelectItem key={m} value={m}>
                  {PAYMENT_METHOD_LABELS[m]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>Juros ou desconto: ajuste o valor pago.</FieldDescription>
        </Field>
      </FieldGroup>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <LoaderCircle className="animate-spin" />}
          Confirmar baixa
        </Button>
      </DialogFooter>
    </form>
  )
}
