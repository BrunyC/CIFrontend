import { api } from '@/lib/api'
import type { PaymentMethod } from '@/features/orders/payment'

export const EXPENSE_CATEGORIES = [
  'merchandise',
  'packaging',
  'shipping',
  'taxes',
  'ads',
  'rent',
  'payroll',
  'software',
  'other',
] as const
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]
export type ExpenseRecurrence = 'none' | 'monthly'
/** paid: baixada; due_today: vence hoje; overdue: passou; upcoming: a vencer. */
export type ExpenseSituation = 'paid' | 'due_today' | 'overdue' | 'upcoming'
/** overdue: todas as vencidas, de qualquer período. */
export type ExpenseStatusFilter = 'open' | 'overdue' | 'paid'

/** Valores em centavos; datas AAAA-MM-DD. */
export interface Expense {
  id: string
  description: string
  category: ExpenseCategory
  amount: number
  dueDate: string
  paymentMethod: PaymentMethod | null
  supplier: string | null
  notes: string | null
  recurrence: ExpenseRecurrence
  paidAt: string | null
  paidAmount: number | null
  situation: ExpenseSituation
  attachment: { filename: string; contentType: string; size: number } | null
  createdAt: string
}

export interface AmountCount {
  amount: number
  count: number
}

export interface ExpenseList {
  from: string
  to: string
  summary: { total: AmountCount; paid: AmountCount; open: AmountCount; overdue: AmountCount }
  items: Expense[]
  total: number
  page: number
  pageSize: number
}

export interface ExpenseQuery {
  from?: string
  to?: string
  status?: ExpenseStatusFilter
  category?: ExpenseCategory
  page?: number
  pageSize?: number
}

export interface ExpenseInput {
  description: string
  category: ExpenseCategory
  amount: number
  dueDate: string
  paymentMethod: PaymentMethod | null
  supplier: string | null
  notes: string | null
  recurrence: ExpenseRecurrence
}

export interface PayInput {
  paidAt: string
  paidAmount: number
  paymentMethod: PaymentMethod | null
}

export interface ExpenseFile {
  filename: string
  contentType: string
  content: string
}

export const expenseKeys = {
  all: ['expenses'] as const,
  list: (q: ExpenseQuery) => ['expenses', q] as const,
}

function queryString(q: object): string {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') params.set(k, String(v))
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

const BASE = '/orders/finance/expenses'

export const expensesApi = {
  list: (q: ExpenseQuery, signal?: AbortSignal) =>
    api<ExpenseList>(`${BASE}${queryString(q)}`, { signal }),
  export: (q: Omit<ExpenseQuery, 'page' | 'pageSize'>) =>
    api<ExpenseFile>(`${BASE}/export${queryString(q)}`),
  create: (body: ExpenseInput) => api<Expense>(BASE, { method: 'POST', body }),
  update: (id: string, body: Partial<ExpenseInput>) =>
    api<Expense>(`${BASE}/${id}`, { method: 'PATCH', body }),
  remove: (id: string) => api<void>(`${BASE}/${id}`, { method: 'DELETE' }),
  pay: (id: string, body: PayInput) => api<Expense>(`${BASE}/${id}/pay`, { method: 'POST', body }),
  unpay: (id: string) => api<Expense>(`${BASE}/${id}/unpay`, { method: 'POST' }),
  putAttachment: (id: string, body: ExpenseFile) =>
    api<Expense>(`${BASE}/${id}/attachment`, { method: 'PUT', body }),
  getAttachment: (id: string) => api<ExpenseFile>(`${BASE}/${id}/attachment`),
  deleteAttachment: (id: string) => api<Expense>(`${BASE}/${id}/attachment`, { method: 'DELETE' }),
}
