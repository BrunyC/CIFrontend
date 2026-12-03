import type { NavigateOptions } from 'react-router'

const SKIP_KEY = 'skipUnsavedGuard'

/**
 * Opções do `navigate()` para sair sem o aviso de alterações não salvas:
 * navegações feitas pelo próprio código depois de salvar ou excluir (ex.:
 * abrir o produto recém-criado).
 */
export function leaveWithoutPrompt(options: Omit<NavigateOptions, 'state'> = {}): NavigateOptions {
  return { ...options, state: { [SKIP_KEY]: true } }
}

/** A navegação foi feita com `leaveWithoutPrompt`. */
export function skipsUnsavedGuard(state: unknown): boolean {
  return typeof state === 'object' && state !== null && SKIP_KEY in state
}
