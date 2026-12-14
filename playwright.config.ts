import { defineConfig, devices } from '@playwright/test'

/**
 * Testes de ponta a ponta contra o app rodando (front + backend). Não sobem
 * servidores: rode antes `npm run dev` aqui e os serviços do Backend.
 * Credenciais por variável de ambiente (ver e2e/README.md).
 */
export default defineConfig({
  testDir: './e2e',
  // Uma conta só: em sequência, para os testes não disputarem os mesmos dados.
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
})
