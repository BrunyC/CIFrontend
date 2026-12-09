import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'sidebar-collapsed'

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Menu lateral recolhido (só ícones) ou aberto. A escolha fica salva no
 * navegador e Ctrl/⌘+B alterna.
 */
export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(readStored)

  const toggle = useCallback(() => setCollapsed((c) => !c), [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0')
    } catch {
      // Sem localStorage (modo privado restrito): vale só nesta aba.
    }
  }, [collapsed])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() === 'b' && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault()
        toggle()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [toggle])

  return { collapsed, toggle }
}
