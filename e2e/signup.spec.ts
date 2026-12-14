import { expect, test } from '@playwright/test'
import { uniqueSuffix } from './support.ts'

// Cada execução cria uma loja nova; só roda quando pedido (E2E_SIGNUP=1).
test.skip(process.env.E2E_SIGNUP !== '1', 'cria uma conta nova: rode com E2E_SIGNUP=1')

test('cadastro de loja entra direto no painel', async ({ page }) => {
  const id = uniqueSuffix().toLowerCase()
  await page.goto('/cadastro')
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Cadastre sua loja', level: 1 })).toBeVisible()

  // Senhas diferentes: o formulário não envia.
  await dialog.getByLabel('Nome da loja').fill(`Loja E2E ${id}`)
  await dialog.getByLabel('Seu nome').fill('Pessoa Teste')
  // Domínio .test: reservado, nenhum e-mail sai de verdade.
  await dialog.getByLabel('E-mail').fill(`e2e-${id}@cardoso.test`)
  await dialog.getByLabel('Senha', { exact: true }).fill('senha-e2e-123')
  await dialog.getByLabel('Confirme a senha').fill('outra-senha')
  await dialog.getByRole('button', { name: 'Criar conta' }).click()
  await expect(dialog.getByText('As senhas não coincidem')).toBeVisible()

  await dialog.getByLabel('Confirme a senha').fill('senha-e2e-123')
  await dialog.getByRole('button', { name: 'Criar conta' }).click()

  await expect(page).toHaveURL('/')
  await expect(page.getByText('Boas-vindas, Pessoa!')).toBeVisible()
  await expect(page.getByText(`Loja E2E ${id}`).first()).toBeVisible()
})
