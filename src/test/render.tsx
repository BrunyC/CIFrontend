import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/features/auth/auth-context'

/** Sessão falsa para componentes que usam `useAuth`; cada função é um `vi.fn()`. */
export function fakeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    status: 'anonymous',
    me: null,
    login: vi.fn().mockResolvedValue(undefined),
    register: vi.fn().mockResolvedValue(undefined),
    acceptInvitation: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
    updateMe: vi.fn(),
    ...overrides,
  }
}

/** Renderiza com a sessão informada e devolve também o `userEvent`. */
export function renderWithAuth(ui: ReactElement, auth: AuthContextValue = fakeAuth()) {
  return {
    user: userEvent.setup(),
    auth,
    ...render(<AuthContext value={auth}>{ui}</AuthContext>),
  }
}
