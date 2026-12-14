import { expect, test } from '@playwright/test'
import { accountMenu, credentials, openLogin } from './support.ts'

test('rota do painel sem sessão leva ao login', async ({ page }) => {
  await page.goto('/pedidos')
  await expect(page).toHaveURL(/\/login/)
  await expect(page.getByRole('dialog', { name: 'Entrar' })).toBeVisible()
})

test('senha errada mostra o erro e continua no login', async ({ page }) => {
  const { email } = credentials()
  const dialog = await openLogin(page)
  await dialog.getByLabel('E-mail').fill(email)
  await dialog.getByLabel('Senha', { exact: true }).fill('senha-errada-e2e')
  await dialog.getByRole('button', { name: 'Entrar' }).click()

  await expect(dialog.getByRole('alert')).toBeVisible()
  await expect(page).toHaveURL(/\/login/)
})

test('a sessão sobrevive ao recarregar e termina ao sair', async ({ page }) => {
  const { email, password } = credentials()
  const dialog = await openLogin(page)
  await dialog.getByLabel('E-mail').fill(email)
  await dialog.getByLabel('Senha', { exact: true }).fill(password)
  await dialog.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL('/')

  // O access token fica só na memória; ao recarregar, o cookie do refresh
  // token recria a sessão. Espera a sessão carregar antes: um reload com a
  // renovação em andamento perde o cookie novo e o token já gasto derruba a sessão.
  await page.goto('/conta')
  await expect(accountMenu(page)).toBeVisible()
  await page.reload()
  await expect(page).toHaveURL('/conta')
  await expect(accountMenu(page)).toBeVisible()

  await accountMenu(page).click()
  await page.getByRole('menuitem', { name: 'Sair' }).click()
  await expect(page).toHaveURL(/\/login/)

  await page.goto('/pedidos')
  await expect(page).toHaveURL(/\/login/)
})
