import { describe, expect, it } from 'vitest'
import type { SupportContact } from './support-api'
import { emailLink, emailSubject, whatsappLink, whatsappMessage } from './support-message'

const contact: SupportContact = {
  code: 'K7QM-2XWD',
  companyName: 'Loja & Cia',
  planName: 'Avançado',
  priority: true,
  whatsapp: '5511999990000',
  email: 'suporte@x.test',
}

describe('mensagem pronta do suporte', () => {
  it('prioritário começa com a marca e leva o código', () => {
    expect(whatsappMessage(contact)).toMatch(
      /^\[Prioritário\] Código K7QM-2XWD · Loja & Cia \(plano Avançado\)/,
    )
    expect(emailSubject(contact)).toBe('[Prioritário] Código K7QM-2XWD · Suporte Loja & Cia')
  })

  it('sem prioridade, só o código', () => {
    expect(emailSubject({ ...contact, priority: false })).toBe(
      'Código K7QM-2XWD · Suporte Loja & Cia',
    )
  })

  it('links com o texto codificado; sem contato, sem link', () => {
    const wa = whatsappLink(contact)!
    expect(wa.startsWith('https://wa.me/5511999990000?text=')).toBe(true)
    expect(decodeURIComponent(wa.split('text=')[1])).toBe(whatsappMessage(contact))
    expect(emailLink(contact)).toContain('mailto:suporte@x.test?subject=%5BPriorit')
    expect(whatsappLink({ ...contact, whatsapp: null })).toBeNull()
    expect(emailLink({ ...contact, email: null })).toBeNull()
  })
})
