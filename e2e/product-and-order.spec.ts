import { expect, test } from '@playwright/test'
import { signIn, uniqueSuffix } from './support.ts'

// Produto criado no primeiro teste é usado no pedido do segundo.
test.describe.configure({ mode: 'serial' })

const id = uniqueSuffix()
const product = { name: `Camiseta E2E ${id}`, sku: `E2E-${id}` }

test.beforeEach(async ({ page }) => {
  await signIn(page)
})

test('cadastra um produto simples e o encontra na lista', async ({ page }) => {
  await page.goto('/produtos/novo')
  await expect(page.getByRole('heading', { name: 'Novo produto' })).toBeVisible()

  await page.getByLabel('Nome', { exact: true }).fill(product.name)
  await page.getByLabel('SKU', { exact: true }).fill(product.sku)
  await page.getByLabel('Custo').fill('20,00')
  await page.getByLabel('Preço de venda').fill('49,90')
  await page.getByRole('button', { name: 'Cadastrar', exact: true }).click()

  await expect(page.getByText('Produto cadastrado')).toBeVisible()
  await expect(page).toHaveURL(/\/produtos\/[^/]+$/)

  await page.goto('/produtos')
  await page.getByLabel('Buscar produtos').fill(product.sku)
  await expect(page.getByRole('main').getByText(product.name)).toBeVisible()
})

test('cria um pedido manual com o produto', async ({ page }) => {
  await page.goto('/pedidos/novo')
  await expect(page.getByRole('heading', { name: 'Novo pedido' })).toBeVisible()

  // Sem itens, o pedido não é criado.
  await page.getByRole('button', { name: 'Criar pedido' }).click()
  await expect(page.getByText('Adicione pelo menos um produto')).toBeVisible()

  await page.getByRole('button', { name: 'Adicionar produto' }).click()
  await page.getByPlaceholder('Buscar por nome ou SKU').fill(product.sku)
  await page.getByRole('option', { name: new RegExp(product.name) }).click()

  await page.getByLabel('Nome', { exact: true }).fill('Cliente E2E')
  await page.getByRole('button', { name: 'Criar pedido' }).click()

  await expect(page.getByText(/Pedido #\d+ criado/)).toBeVisible()
  await expect(page).toHaveURL(/\/pedidos\/[^/]+$/)
  await expect(page.getByRole('main').getByText(product.name)).toBeVisible()
})
