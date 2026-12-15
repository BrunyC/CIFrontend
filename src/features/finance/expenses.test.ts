import { describe, expect, it } from 'vitest'
import {
  dayLabel,
  expenseFromForm,
  fileSizeLabel,
  isMonth,
  monthLabel,
  monthRange,
  shiftMonth,
  type ExpenseForm,
} from './expenses'

const form: ExpenseForm = {
  description: '  Aluguel  ',
  category: 'rent',
  amount: '1.500,00',
  dueDate: '2026-12-10',
  paymentMethod: '',
  supplier: ' ',
  notes: '',
  recurrence: 'monthly',
}

describe('meses', () => {
  it('intervalo, navegação e nome', () => {
    expect(monthRange('2027-02')).toEqual({ from: '2027-02-01', to: '2027-02-28' })
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
    expect(monthLabel('2026-12')).toBe('Dezembro de 2026')
    expect(isMonth('2026-13')).toBe(false)
    expect(isMonth('2026-12')).toBe(true)
    expect(dayLabel('2026-12-05')).toBe('05/12/2026')
  })
})

describe('expenseFromForm', () => {
  it('monta o corpo com centavos e vazios como null', () => {
    expect(expenseFromForm(form)).toEqual({
      ok: true,
      value: {
        description: 'Aluguel',
        category: 'rent',
        amount: 150000,
        dueDate: '2026-12-10',
        paymentMethod: null,
        supplier: null,
        notes: null,
        recurrence: 'monthly',
      },
    })
  })

  it('aponta cada campo que falta', () => {
    const r = expenseFromForm({
      ...form,
      description: ' ',
      category: '',
      amount: 'abc',
      dueDate: '',
    })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(Object.keys(r.errors).sort()).toEqual(['amount', 'category', 'description', 'dueDate'])
    }
    const zero = expenseFromForm({ ...form, amount: '0' })
    expect(zero.ok || zero.errors.amount).toBe('Informe o valor')
  })
})

describe('fileSizeLabel', () => {
  it('KB e MB', () => {
    expect(fileSizeLabel(17)).toBe('1 KB')
    expect(fileSizeLabel(300 * 1024)).toBe('300 KB')
    expect(fileSizeLabel(1.5 * 1024 * 1024)).toBe('1,5 MB')
  })
})
