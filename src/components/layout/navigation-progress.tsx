import { useNavigation } from 'react-router'

/**
 * Barra no topo enquanto a próxima tela é baixada (a tela atual continua
 * visível até a nova estar pronta). Só aparece depois de 150 ms, pelo CSS,
 * para troca rápida de tela não piscar.
 */
export function NavigationProgress() {
  if (useNavigation().state === 'idle') return null
  return (
    <div
      role="progressbar"
      aria-label="Carregando a tela"
      className="fixed inset-x-0 top-0 z-50 h-1 animate-[nav-progress-in_0s_150ms_forwards] overflow-hidden bg-primary/20 opacity-0"
    >
      <div className="h-full w-1/3 animate-[nav-progress_1s_ease-in-out_infinite] bg-cta" />
    </div>
  )
}
