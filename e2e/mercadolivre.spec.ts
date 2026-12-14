import { expect, test } from '@playwright/test'
import { signIn } from './support.ts'

// O login no site do Mercado Livre bloqueia navegador automatizado: estes testes
// cobrem o nosso lado (ida com PKCE e confirmação de desconectar). A volta do
// ML é testada à mão pelo domínio do ngrok.

test.beforeEach(async ({ page }) => {
  await signIn(page)
})

test('Conectar leva à autorização do Mercado Livre com PKCE', async ({ page }) => {
  // Não chega ao site do ML: a ida é interceptada e conferida.
  await page.route(/auth\.mercadoli(vre|bre)\.com/, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<p>autorização do ML (interceptada)</p>' }),
  )
  await page.goto('/integracoes')
  const authorize = page.waitForRequest(/auth\.mercadoli(vre|bre)\.com/)
  await page.getByRole('button', { name: /^Conectar/ }).click()

  const url = new URL((await authorize).url())
  expect(url.pathname).toBe('/authorization')
  expect(url.searchParams.get('response_type')).toBe('code')
  expect(url.searchParams.get('code_challenge_method')).toBe('S256')
  expect(url.searchParams.get('code_challenge')).toMatch(/^[\w-]{43}$/)
  expect(url.searchParams.get('state')).toBeTruthy()
  expect(url.searchParams.get('redirect_uri')).toMatch(
    /\/api\/integrations\/mercadolivre\/callback$/,
  )

  // O cookie que amarra a volta ao navegador que começou a conexão.
  const cookies = await page.context().cookies()
  const binding = cookies.find((c) => c.path === '/api/integrations/mercadolivre/callback')
  expect(binding?.httpOnly).toBe(true)
})

test('Desconectar pede confirmação e Cancelar mantém a conta', async ({ page }) => {
  await page.goto('/integracoes')
  const disconnect = page.getByRole('button', { name: 'Desconectar' }).first()
  await page.getByRole('button', { name: /^Conectar/ }).waitFor()
  test.skip((await disconnect.count()) === 0, 'nenhuma conta do ML conectada na conta de testes')

  await disconnect.click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog.getByRole('heading', { name: /^Desconectar .+\?$/ })).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancelar' }).click()

  await expect(dialog).toBeHidden()
  await expect(disconnect).toBeVisible()
})
