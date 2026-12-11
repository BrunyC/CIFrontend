import { describe, expect, it } from 'vitest'
import { certificateFileProblem, certificateStatus, fileToBase64, formatCnpj } from './certificate'

const NOW = Date.parse('2026-12-11T15:00:00Z')

describe('certificateStatus', () => {
  it('válido, vencendo em até 30 dias e vencido', () => {
    expect(certificateStatus({ notAfter: '2027-06-01T00:00:00Z' }, NOW).state).toBe('valid')
    expect(certificateStatus({ notAfter: '2026-12-20T15:00:00Z' }, NOW)).toEqual({
      state: 'expiring',
      daysLeft: 9,
    })
    expect(certificateStatus({ notAfter: '2026-12-01T15:00:00Z' }, NOW).state).toBe('expired')
  })
})

describe('certificateFileProblem', () => {
  it('aceita .pfx e .p12 de tamanho de certificado', () => {
    expect(certificateFileProblem({ name: 'empresa.PFX', size: 4000 })).toBeNull()
    expect(certificateFileProblem({ name: 'empresa.p12', size: 4000 })).toBeNull()
  })

  it('recusa outra extensão, vazio ou grande demais', () => {
    expect(certificateFileProblem({ name: 'empresa.cer', size: 4000 })).toMatch('.pfx ou .p12')
    expect(certificateFileProblem({ name: 'a.pfx', size: 0 })).toMatch('não parece')
    expect(certificateFileProblem({ name: 'a.pfx', size: 200_000 })).toMatch('não parece')
  })
})

describe('fileToBase64', () => {
  it('converte os bytes do arquivo', async () => {
    const blob = new Blob([new Uint8Array([0, 1, 2, 250, 255])])
    expect(await fileToBase64(blob)).toBe('AAEC+v8=')
  })
})

describe('formatCnpj', () => {
  it('pontua o CNPJ', () => {
    expect(formatCnpj('11222333000181')).toBe('11.222.333/0001-81')
  })
})
