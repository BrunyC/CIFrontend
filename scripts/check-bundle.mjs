/**
 * Confere o build de produção (`dist/`) antes de publicar: tudo o que está
 * lá vai para o navegador de qualquer pessoa. Falha se encontrar mapa de
 * código-fonte, algo com cara de segredo ou variável de ambiente que não
 * esteja na lista das públicas.
 *
 * Uso: npm run build && npm run check:bundle
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative } from 'node:path'

/**
 * Variáveis `VITE_*` liberadas para o código do navegador. O Vite embute o
 * valor no build: só entra aqui o que pode ser público (nunca chave, senha
 * ou token).
 */
const PUBLIC_ENV = new Set([])

const TEXT_FILES = new Set(['.js', '.mjs', '.css', '.html', '.json', '.txt', '.csv', '.svg'])

const SECRET_PATTERNS = [
  ['chave privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['token JWT', /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\./],
  ['chave da AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['chave do Google', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['chave do Stripe', /\b[sr]k_(live|test)_[0-9A-Za-z]{16,}/],
  ['token do GitHub', /\bgh[pousr]_[0-9A-Za-z]{36,}\b/],
  ['token do Slack', /\bxox[abposr]-[0-9A-Za-z-]{10,}/],
  [
    'valor atribuído a senha, segredo ou token',
    /\b(?:secret|password|passwd|api[_-]?key|access[_-]?token|client[_-]?secret)["']?\s*[:=]\s*["'][A-Za-z0-9+/_.=-]{16,}["']/i,
  ],
]

function filesIn(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? filesIn(path) : [path]
  })
}

const problems = []

let dist
try {
  dist = filesIn('dist')
} catch {
  console.error('dist/ não encontrado: rode `npm run build` antes.')
  process.exit(1)
}

for (const file of dist) {
  const name = relative('.', file)
  if (file.endsWith('.map')) {
    problems.push(`${name}: mapa de código-fonte não deve ser publicado`)
    continue
  }
  if (!TEXT_FILES.has(extname(file))) continue
  const content = readFileSync(file, 'utf8')
  for (const [label, pattern] of SECRET_PATTERNS) {
    if (pattern.test(content)) problems.push(`${name}: parece ter ${label}`)
  }
}

// Variáveis de ambiente lidas pelo código do navegador.
for (const file of filesIn('src')) {
  if (!/\.(ts|tsx)$/.test(file)) continue
  const content = readFileSync(file, 'utf8')
  for (const [, variable] of content.matchAll(/import\.meta\.env\.(VITE_[A-Z0-9_]+)/g)) {
    if (!PUBLIC_ENV.has(variable)) {
      problems.push(
        `${relative('.', file)}: ${variable} não está na lista PUBLIC_ENV de scripts/check-bundle.mjs (o valor iria para o navegador)`,
      )
    }
  }
}

if (problems.length > 0) {
  console.error(`Build com ${problems.length} problema(s):`)
  for (const p of problems) console.error(`  - ${p}`)
  process.exit(1)
}
console.log(`Build conferido: ${dist.length} arquivo(s), nenhum segredo ou mapa de código-fonte.`)
