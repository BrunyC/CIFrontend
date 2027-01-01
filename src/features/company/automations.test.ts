import { describe, expect, it } from 'vitest'
import type { AutomationSettings } from './company-api'
import {
  buildAutomationsInput,
  hourLabel,
  toAutomationsDraft,
  type AutomationsErrors,
} from './automations'

const defaults: AutomationSettings = {
  purchases: { costUpdate: 'average', createPayables: true },
  stock: { alertDays: 7 },
  accountant: { email: null, monthlyXml: false },
  nfeNumbers: { autoVoid: false },
  channelCancel: { autoCancelInvoice: false },
  digest: { email: false, whatsapp: false, hour: 8 },
}

describe('automações', () => {
  it('volta o mesmo que veio quando nada muda', () => {
    const errors: AutomationsErrors = {}
    expect(buildAutomationsInput(toAutomationsDraft(defaults), errors)).toEqual(defaults)
    expect(errors).toEqual({})
  })

  it('dias do aviso de estoque: inteiro de 1 a 60', () => {
    for (const alertDays of ['0', '61', '2,5', '']) {
      const errors: AutomationsErrors = {}
      expect(
        buildAutomationsInput({ ...toAutomationsDraft(defaults), alertDays }, errors),
      ).toBeNull()
      expect(errors.alertDays).toBe('De 1 a 60 dias')
    }
  })

  it('XML do mês pede o e-mail do contador', () => {
    const errors: AutomationsErrors = {}
    buildAutomationsInput({ ...toAutomationsDraft(defaults), monthlyXml: true }, errors)
    expect(errors.accountantEmail).toBe('Informe o e-mail do contador para mandar o XML do mês')
  })

  it('e-mail do contador em minúsculas e conferido', () => {
    const errors: AutomationsErrors = {}
    const input = buildAutomationsInput(
      {
        ...toAutomationsDraft(defaults),
        accountantEmail: ' Contador@Escritorio.test ',
        monthlyXml: true,
      },
      errors,
    )
    expect(input?.accountant).toEqual({ email: 'contador@escritorio.test', monthlyXml: true })
    const bad: AutomationsErrors = {}
    buildAutomationsInput({ ...toAutomationsDraft(defaults), accountantEmail: 'contador@' }, bad)
    expect(bad.accountantEmail).toBe('E-mail inválido')
  })

  it('hora com dois dígitos', () => {
    expect(hourLabel(8)).toBe('08:00')
  })
})
