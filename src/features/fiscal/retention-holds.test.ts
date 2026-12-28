import { describe, expect, it } from 'vitest'
import { companyHeld, holdInput, holdTitle, keyDigits, textValid } from './retention-holds'
import type { RetentionHold } from './retention-holds-api'

const KEY = '35261211444777000161550010000000241203964164'
const reason = 'Fiscalização da SEFAZ sobre 2026'

describe('bloqueios de exclusão', () => {
  it('aceita a chave colada do DANFE (com espaços) e exige o motivo', () => {
    expect(keyDigits('3526 1211 4447')).toBe('352612114447')
    expect(holdInput('document', KEY.replace(/(\d{4})(?=\d)/g, '$1 '), reason)).toEqual({
      scope: 'document',
      accessKey: KEY,
      reason,
    })
    expect(holdInput('document', '123', reason)).toBeNull()
    expect(holdInput('document', KEY, 'curto')).toBeNull()
    expect(holdInput('company', '', `  ${reason}  `)).toEqual({ scope: 'company', reason })
    expect(textValid('x'.repeat(501))).toBe(false)
  })

  it('título e aviso da empresa toda', () => {
    expect(holdTitle({ scope: 'company', document: null })).toBe('Empresa toda')
    expect(
      holdTitle({
        scope: 'document',
        document: {
          kind: 'sale',
          accessKey: KEY,
          series: 1,
          number: 2,
          label: 'NF-e 1/2 do pedido #3',
        },
      }),
    ).toBe('NF-e 1/2 do pedido #3')
    const company = { scope: 'company', active: true } as RetentionHold
    expect(companyHeld([company])).toBe(true)
    expect(companyHeld([{ ...company, active: false }])).toBe(false)
    expect(companyHeld(undefined)).toBe(false)
  })
})
