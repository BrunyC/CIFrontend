// Preparação dos testes do Vitest. Os testes de componente rodam no jsdom
// (`// @vitest-environment jsdom` no topo do arquivo); os demais, no Node.
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'

afterEach(async () => {
  if (typeof document === 'undefined') return
  const { cleanup } = await import('@testing-library/react')
  cleanup()
})
