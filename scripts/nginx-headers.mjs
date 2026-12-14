/**
 * Gera as diretivas `add_header` do nginx a partir de `security-headers.ts`,
 * para a imagem Docker repetir exatamente os cabeçalhos do `vite preview`
 * (uma fonte só; nada copiado à mão).
 *
 * Uso: node scripts/nginx-headers.mjs > security-headers.conf
 */
import { SECURITY_HEADERS } from '../security-headers.ts'

const lines = Object.entries(SECURITY_HEADERS).map(([name, value]) => {
  if (!/^[A-Za-z-]+$/.test(name) || /["\\\r\n$]/.test(value)) {
    throw new Error(`Cabeçalho que o nginx não aceitaria como está: ${name}`)
  }
  // `always`: vale também para respostas de erro (404, 5xx).
  return `add_header ${name} "${value}" always;`
})

process.stdout.write(`# Gerado por scripts/nginx-headers.mjs. Não edite.\n${lines.join('\n')}\n`)
