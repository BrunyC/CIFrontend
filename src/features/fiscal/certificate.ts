import type { NfeCertificateSummary } from '@/features/company/company-api'

/** Dias antes do vencimento em que o certificado passa a ser avisado (igual ao servidor). */
export const CERTIFICATE_WARNING_DAYS = 30
/** Um A1 tem poucos KB. */
export const MAX_CERTIFICATE_BYTES = 64 * 1024

const DAY_MS = 24 * 60 * 60_000

export type CertificateState = 'valid' | 'expiring' | 'expired'

export interface CertificateStatus {
  state: CertificateState
  /** Dias até vencer (0 ou negativo = vencido). */
  daysLeft: number
}

export function certificateStatus(
  certificate: Pick<NfeCertificateSummary, 'notAfter'>,
  now = Date.now(),
): CertificateStatus {
  const left = Date.parse(certificate.notAfter) - now
  const daysLeft = Math.ceil(left / DAY_MS)
  if (left < 0) return { state: 'expired', daysLeft }
  return { state: daysLeft <= CERTIFICATE_WARNING_DAYS ? 'expiring' : 'valid', daysLeft }
}

/** "11.222.333/0001-81". */
export function formatCnpj(cnpj: string): string {
  return cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
}

/** Confere o arquivo escolhido antes de enviar (null = ok). */
export function certificateFileProblem(file: { name: string; size: number }): string | null {
  if (!/\.(pfx|p12)$/i.test(file.name)) {
    return 'Escolha o arquivo do certificado A1 (.pfx ou .p12)'
  }
  if (file.size === 0 || file.size > MAX_CERTIFICATE_BYTES) {
    return 'Este arquivo não parece um certificado A1 (.pfx ou .p12)'
  }
  return null
}

/** Conteúdo do arquivo em base64, como o servidor espera. */
export async function fileToBase64(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}
