import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'lists-expanded'
const listeners = new Set<() => void>()

function read(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

let expanded = read()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Listas expandidas (a página rola) ou contidas (a tabela ocupa o resto da tela
 * e rola por dentro). Vale para todas as listas e fica salvo no navegador.
 */
export function useListExpanded() {
  return useSyncExternalStore(subscribe, () => expanded)
}

export function setListExpanded(value: boolean) {
  expanded = value
  try {
    localStorage.setItem(STORAGE_KEY, value ? '1' : '0')
  } catch {
    // Sem localStorage: vale até recarregar a página.
  }
  listeners.forEach((l) => l())
}
