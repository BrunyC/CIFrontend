/**
 * Gera os ícones do app (PNG) a partir de `public/favicon.svg`, para ficarem
 * iguais ao logo: o do iPhone (180, quadrado cheio: o iOS arredonda), os do
 * manifest.json (192 e 512 como o favicon) e o "maskable" (512, quadrado cheio com
 * o logo dentro da área segura de 80%, para o Android recortar no formato dele).
 *
 * Uso (depois de mudar o logo): node scripts/app-icons.mjs
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url), 'utf8')
const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
// Fundo cheio (sem o canto arredondado do favicon) com o desenho por cima.
const square = (scale) => {
  const offset = (32 - 32 * scale) / 2
  const drawing = inner.replace(/<rect[^>]*\/>/, '')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#1f4fd1"/><g transform="translate(${offset} ${offset}) scale(${scale})">${drawing}</g></svg>`
}

const icons = [
  { file: 'apple-touch-icon.png', size: 180, svg: square(1) },
  { file: 'icon-192.png', size: 192, svg },
  { file: 'icon-512.png', size: 512, svg },
  { file: 'icon-maskable-512.png', size: 512, svg: square(0.8) },
]

const browser = await chromium.launch()
for (const icon of icons) {
  const page = await browser.newPage({ viewport: { width: icon.size, height: icon.size } })
  const sized = icon.svg.replace('<svg ', `<svg width="${icon.size}" height="${icon.size}" `)
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${sized}</body></html>`,
  )
  const out = fileURLToPath(new URL(`../public/${icon.file}`, import.meta.url))
  await page.screenshot({ path: out, omitBackground: true })
  await page.close()
  console.log(`public/${icon.file} (${icon.size}x${icon.size})`)
}
await browser.close()
