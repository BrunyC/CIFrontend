import { useEffect, useRef } from 'react'
import { useBlocker } from 'react-router'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { skipsUnsavedGuard } from '@/lib/unsaved-changes'

/**
 * Avisa antes de sair da tela com alterações não salvas: diálogo ao navegar
 * dentro do app (links, menu, voltar do navegador) e o aviso do navegador ao
 * recarregar ou fechar a aba. Mudar só a busca da URL (filtros, página) não
 * conta como sair.
 */
export function UnsavedChangesGuard({ when }: { when: boolean }) {
  // Ref: a decisão usa sempre o valor atual, mesmo numa navegação disparada
  // logo depois de salvar (antes de a tela renderizar de novo).
  const dirty = useRef(when)
  useEffect(() => {
    dirty.current = when
  }, [when])

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty.current &&
      currentLocation.pathname !== nextLocation.pathname &&
      !skipsUnsavedGuard(nextLocation.state),
  )

  useEffect(() => {
    if (!when) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [when])

  return (
    <AlertDialog
      open={blocker.state === 'blocked'}
      onOpenChange={(open) => {
        if (!open && blocker.state === 'blocked') blocker.reset()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sair sem salvar?</AlertDialogTitle>
          <AlertDialogDescription>
            Há alterações não salvas nesta tela. Se você sair agora, elas serão perdidas.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Continuar editando</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={(e) => {
              // Sem o fechamento automático (que chamaria reset e cancelaria a
              // saída): o diálogo fecha quando o bloqueio é liberado.
              e.preventDefault()
              blocker.proceed?.()
            }}
          >
            Sair sem salvar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
