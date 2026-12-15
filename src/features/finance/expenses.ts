import { prepareImage } from '@/lib/image'
import { parseMoneyInput } from '@/lib/money'
import type { PaymentMethod } from '@/features/orders/payment'
import type {
  ExpenseCategory,
  ExpenseFile,
  ExpenseInput,
  ExpenseRecurrence,
  ExpenseSituation,
} from './expenses-api'

export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  merchandise: 'Mercadoria/fornecedor',
  packaging: 'Embalagem',
  shipping: 'Frete avulso',
  taxes: 'Impostos',
  ads: 'Anúncios',
  rent: 'Aluguel',
  payroll: 'Salários',
  software: 'Sistemas e assinaturas',
  other: 'Outros',
}

export const SITUATION_LABELS: Record<ExpenseSituation, string> = {
  paid: 'Paga',
  due_today: 'Vence hoje',
  overdue: 'Vencida',
  upcoming: 'A vencer',
}

/** Cor do selo da situação (vencida chama atenção; paga fica discreta). */
export const SITUATION_TONES: Record<ExpenseSituation, string> = {
  paid: 'bg-mark/15 text-mark',
  due_today: 'bg-warning/15 text-warning',
  overdue: 'bg-destructive/10 text-destructive',
  upcoming: 'bg-muted text-muted-foreground',
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

export function isMonth(value: string | null): value is string {
  return !!value && MONTH.test(value)
}

/** Primeiro e último dia do mês (AAAA-MM). */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` }
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return d.toISOString().slice(0, 7)
}

const monthFormat = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** "dezembro de 2026" → "Dezembro de 2026". */
export function monthLabel(month: string): string {
  const text = monthFormat.format(new Date(`${month}-15T00:00:00Z`))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** AAAA-MM-DD → dd/mm/aaaa. */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split('-')
  return `${d}/${m}/${y}`
}

export interface ExpenseForm {
  description: string
  category: ExpenseCategory | ''
  amount: string
  dueDate: string
  paymentMethod: PaymentMethod | ''
  supplier: string
  notes: string
  recurrence: ExpenseRecurrence
}

export type ExpenseFormErrors = Partial<
  Record<'description' | 'category' | 'amount' | 'dueDate', string>
>

/** Confere o formulário e monta o corpo da requisição. */
export function expenseFromForm(
  form: ExpenseForm,
): { ok: true; value: ExpenseInput } | { ok: false; errors: ExpenseFormErrors } {
  const errors: ExpenseFormErrors = {}
  const description = form.description.trim()
  if (!description) errors.description = 'Informe a descrição'
  if (!form.category) errors.category = 'Escolha a categoria'
  const amount = parseMoneyInput(form.amount)
  if (amount === undefined) errors.amount = 'Valor inválido'
  else if (!amount || amount <= 0) errors.amount = 'Informe o valor'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.dueDate)) errors.dueDate = 'Informe o vencimento'
  if (Object.keys(errors).length > 0 || !form.category || !amount) return { ok: false, errors }
  return {
    ok: true,
    value: {
      description,
      category: form.category,
      amount,
      dueDate: form.dueDate,
      paymentMethod: form.paymentMethod || null,
      supplier: form.supplier.trim() || null,
      notes: form.notes.trim() || null,
      recurrence: form.recurrence,
    },
  }
}

/** Comprovante: até 1 MB depois de preparado (vai em base64). */
export const ATTACHMENT_MAX_BYTES = 1024 * 1024
export const ATTACHMENT_ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp'

export function fileSizeLabel(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

/** Foto do celular é reduzida (JPEG); PDF vai como está. */
export async function prepareAttachment(file: File): Promise<ExpenseFile> {
  if (file.type === 'application/pdf') {
    if (file.size > ATTACHMENT_MAX_BYTES) {
      throw new Error('O PDF pode ter até 1 MB.')
    }
    return { filename: file.name, contentType: file.type, content: await blobToBase64(file) }
  }
  const { blob } = await prepareImage(file)
  if (blob.size > ATTACHMENT_MAX_BYTES) {
    throw new Error('A imagem ficou maior que 1 MB mesmo reduzida.')
  }
  return {
    filename: file.name.replace(/\.[^.]*$/, '') + '.jpg',
    contentType: 'image/jpeg',
    content: await blobToBase64(blob),
  }
}

/** Baixa o comprovante (base64) com o nome guardado. */
export function downloadBase64(file: ExpenseFile) {
  const bytes = Uint8Array.from(atob(file.content), (c) => c.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([bytes], { type: file.contentType }))
  const a = document.createElement('a')
  a.href = url
  a.download = file.filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
