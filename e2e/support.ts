import { expect, type Page } from '@playwright/test'

/** Conta usada nos testes, vinda do ambiente (nunca do código). */
export function credentials(): { email: string; password: string } {
  const email = process.env.E2E_EMAIL
  const password = process.env.E2E_PASSWORD
  if (!email || !password) {
    throw new Error('Defina E2E_EMAIL e E2E_PASSWORD com uma conta de testes (ver e2e/README.md)')
  }
  return { email, password }
}

/**
 * Entra pela API, sem passar pela tela: o cookie do refresh token fica no
 * contexto da página e o app restaura a sessão ao abrir. Cada teste faz o
 * próprio login porque o backend troca o refresh token a cada uso e revoga a
 * sessão se um token já usado voltar (uma sessão salva não pode ser
 * reaproveitada entre testes).
 */
export async function signIn(page: Page) {
  const res = await page.request.post('/api/auth/login', { data: credentials() })
  expect(res.ok(), `login pela API respondeu ${res.status()}`).toBe(true)
}

/** Sufixo único por execução: os dados criados não colidem entre rodadas. */
export function uniqueSuffix(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase()
}

/** Abre a caixa de login da página inicial. */
export async function openLogin(page: Page) {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Entrar' }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Entrar' })
  await expect(dialog).toBeVisible()
  return dialog
}

/** Menu da conta no topo do painel: só aparece com a sessão carregada. */
export function accountMenu(page: Page) {
  return page.locator('header [data-slot="dropdown-menu-trigger"]')
}
