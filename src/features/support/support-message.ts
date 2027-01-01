import { SUPPORT_PRIORITY_TAG, type SupportContact } from './support-api'

/** Começo da mensagem/assunto: marca de prioridade (se houver) e o código. */
function prefix(contact: SupportContact): string {
  return [contact.priority && SUPPORT_PRIORITY_TAG, `Código ${contact.code}`]
    .filter(Boolean)
    .join(' ')
}

/** Mensagem pronta do WhatsApp (a pessoa completa com a dúvida). */
export function whatsappMessage(contact: SupportContact): string {
  return `${prefix(contact)} · ${contact.companyName} (plano ${contact.planName})\n\nOlá! Preciso de ajuda com: `
}

export function whatsappLink(contact: SupportContact): string | null {
  if (!contact.whatsapp) return null
  return `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(whatsappMessage(contact))}`
}

export function emailSubject(contact: SupportContact): string {
  return `${prefix(contact)} · Suporte ${contact.companyName}`
}

export function emailLink(contact: SupportContact): string | null {
  if (!contact.email) return null
  const body = `Empresa: ${contact.companyName}\nPlano: ${contact.planName}\nCódigo de atendimento: ${contact.code}\n\nOlá! Preciso de ajuda com: `
  return `mailto:${contact.email}?subject=${encodeURIComponent(emailSubject(contact))}&body=${encodeURIComponent(body)}`
}
