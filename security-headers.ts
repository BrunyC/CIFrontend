/**
 * Cabeçalhos de segurança da página do app em produção. A Content-Security-Policy
 * é a principal defesa contra XSS: o access token fica na memória da página e um
 * script injetado poderia lê-lo. Só scripts do próprio app rodam.
 *
 * Valem no `vite preview` (o build de produção) e devem ser copiados para a
 * hospedagem quando ela for escolhida. No `vite dev` não se aplicam: o Vite
 * injeta scripts inline para recarregar a tela sozinho.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  // Componentes (Radix, sonner) posicionam elementos com style inline.
  "style-src 'self' 'unsafe-inline'",
  // Fotos dos produtos (/storage, mesma origem), prévias locais (blob:) e as
  // miniaturas dos anúncios importados do Mercado Livre.
  "img-src 'self' data: blob: https://*.mlstatic.com",
  "font-src 'self' data:",
  // API e armazenamento na mesma origem (/api e /storage).
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
}
