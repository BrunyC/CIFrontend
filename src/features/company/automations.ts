import { MAX_STOCK_ALERT_DAYS, MIN_STOCK_ALERT_DAYS, type AutomationSettings } from './company-api'

/** Campos do formulário (texto onde o vendedor digita). */
export interface AutomationsDraft {
  costUpdate: AutomationSettings['purchases']['costUpdate']
  createPayables: boolean
  alertDays: string
  accountantEmail: string
  monthlyXml: boolean
  autoVoid: boolean
  autoCancelInvoice: boolean
  digestEmail: boolean
  digestWhatsapp: boolean
  digestHour: number
}

export type AutomationsErrors = Partial<Record<'alertDays' | 'accountantEmail', string>>

export const DIGEST_HOURS = Array.from({ length: 24 }, (_, h) => h)

export const hourLabel = (h: number) => `${String(h).padStart(2, '0')}:00`

export function toAutomationsDraft(a: AutomationSettings): AutomationsDraft {
  return {
    costUpdate: a.purchases.costUpdate,
    createPayables: a.purchases.createPayables,
    alertDays: String(a.stock.alertDays),
    accountantEmail: a.accountant.email ?? '',
    monthlyXml: a.accountant.monthlyXml,
    autoVoid: a.nfeNumbers.autoVoid,
    autoCancelInvoice: a.channelCancel.autoCancelInvoice,
    digestEmail: a.digest.email,
    digestWhatsapp: a.digest.whatsapp,
    digestHour: a.digest.hour,
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Confere o formulário; com erro, devolve null e preenche `errors`. */
export function buildAutomationsInput(
  d: AutomationsDraft,
  errors: AutomationsErrors,
): AutomationSettings | null {
  const days = d.alertDays.trim()
  const alertDays = /^\d+$/.test(days) ? Number(days) : NaN
  if (
    !Number.isInteger(alertDays) ||
    alertDays < MIN_STOCK_ALERT_DAYS ||
    alertDays > MAX_STOCK_ALERT_DAYS
  ) {
    errors.alertDays = `De ${MIN_STOCK_ALERT_DAYS} a ${MAX_STOCK_ALERT_DAYS} dias`
  }
  const email = d.accountantEmail.trim().toLowerCase()
  if (email && !EMAIL.test(email)) errors.accountantEmail = 'E-mail inválido'
  else if (d.monthlyXml && !email) {
    errors.accountantEmail = 'Informe o e-mail do contador para mandar o XML do mês'
  }
  if (Object.keys(errors).length > 0) return null
  return {
    purchases: { costUpdate: d.costUpdate, createPayables: d.createPayables },
    stock: { alertDays },
    accountant: { email: email || null, monthlyXml: d.monthlyXml },
    nfeNumbers: { autoVoid: d.autoVoid },
    channelCancel: { autoCancelInvoice: d.autoCancelInvoice },
    digest: { email: d.digestEmail, whatsapp: d.digestWhatsapp, hour: d.digestHour },
  }
}
