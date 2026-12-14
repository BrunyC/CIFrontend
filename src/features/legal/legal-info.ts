/**
 * Dados do responsável pela plataforma usados na Política de privacidade e
 * nos Termos de uso. Os que dependem da abertura do CNPJ ficam `null` e
 * aparecem como "[a definir: …]" na página; com algum `null`, a página mostra
 * o aviso de rascunho.
 */
export const LEGAL_INFO = {
  /** Razão social de quem opera a plataforma (controlador dos dados). */
  companyName: null as string | null,
  /** CNPJ. */
  document: null as string | null,
  /** Endereço completo da sede. */
  address: null as string | null,
  /** E-mail para pedidos sobre dados pessoais (canal do encarregado). */
  privacyEmail: null as string | null,
  /** E-mail de suporte e contato geral. */
  supportEmail: null as string | null,
  /** Nome do encarregado pelo tratamento de dados (DPO). */
  dpoName: null as string | null,
  /** Onde ficam os servidores e com quem (hospedagem, arquivos, e-mail). */
  hosting: null as string | null,
  /** Cidade/UF do foro dos Termos. */
  forum: null as string | null,
  /** Data da versão em vigor dos dois documentos. */
  updatedAt: '14/12/2026',
}

export type LegalField = Exclude<keyof typeof LEGAL_INFO, 'updatedAt'>

export const LEGAL_LABELS: Record<LegalField, string> = {
  companyName: 'razão social',
  document: 'CNPJ',
  address: 'endereço',
  privacyEmail: 'e-mail de privacidade',
  supportEmail: 'e-mail de suporte',
  dpoName: 'nome do encarregado',
  hosting: 'provedores de hospedagem, arquivos e e-mail',
  forum: 'cidade do foro',
}

/** Rascunho enquanto faltar algum dado (ou até a revisão jurídica). */
export function isLegalDraft(info: typeof LEGAL_INFO = LEGAL_INFO): boolean {
  return (Object.keys(LEGAL_LABELS) as LegalField[]).some((field) => !info[field])
}
