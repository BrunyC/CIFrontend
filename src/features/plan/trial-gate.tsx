import { Clock, Gauge, Lock } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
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
import { useAuth } from '@/features/auth/use-auth'
import { allowedAfterTrial, PLAN_PATH, showTrialReminder } from './plan'
import { useTrialStatus } from './use-trial-status'

/** Teste encerrado: qualquer tela fora do menu do usuário vai para Plano e uso. */
export function TrialGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { expired } = useTrialStatus()
  if (expired && !allowedAfterTrial(pathname)) return <Navigate to={PLAN_PATH} replace />
  return children
}

/** No lugar do menu lateral depois que o teste acaba. */
export function TrialEndedNav({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean
  onNavigate?: () => void
}) {
  if (collapsed) {
    return (
      <Link
        to={PLAN_PATH}
        onClick={onNavigate}
        className="flex justify-center rounded-md p-2 text-warning-foreground hover:bg-accent"
        aria-label="Teste grátis encerrado: ver planos"
        title="Teste grátis encerrado: ver planos"
      >
        <Lock className="size-5" aria-hidden />
      </Link>
    )
  }
  return (
    <div className="space-y-3 rounded-lg border bg-background p-4 text-sm">
      <p className="flex items-center gap-2 font-medium">
        <Lock className="size-4 shrink-0 text-warning-foreground" aria-hidden />
        Teste grátis encerrado
      </p>
      <p className="text-muted-foreground">
        Assine um plano para voltar a usar a plataforma. Seus dados continuam guardados.
      </p>
      <Link
        to={PLAN_PATH}
        onClick={onNavigate}
        className="flex items-center gap-2 font-medium text-primary underline-offset-4 hover:underline"
      >
        <Gauge className="size-4" aria-hidden />
        Ver planos
      </Link>
    </div>
  )
}

const reminderKey = (tenantId: string) => `cardoso:aviso-fim-do-teste:${tenantId}`

function reminderSeen(tenantId: string): boolean {
  try {
    return sessionStorage.getItem(reminderKey(tenantId)) === '1'
  } catch {
    return false
  }
}

function markReminderSeen(tenantId: string): void {
  try {
    sessionStorage.setItem(reminderKey(tenantId), '1')
  } catch {
    // Sem sessionStorage (modo restrito): o aviso volta na próxima tela, sem problema.
  }
}

const DAY = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' })

/**
 * Aviso dos últimos 5 dias do teste: aparece a cada entrada na plataforma
 * (uma vez por sessão do navegador), até o último dia.
 */
export function TrialReminderDialog() {
  const { me } = useAuth()
  const navigate = useNavigate()
  const status = useTrialStatus()
  const tenantId = me?.tenant.id
  const [open, setOpen] = useState(
    () => !!tenantId && showTrialReminder(status) && !reminderSeen(tenantId),
  )
  if (!tenantId || !status.endsAt) return null

  const close = () => {
    markReminderSeen(tenantId)
    setOpen(false)
  }
  const when =
    status.daysLeft === 0
      ? 'termina hoje'
      : `termina em ${status.daysLeft} ${status.daysLeft === 1 ? 'dia' : 'dias'}`

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Clock className="size-5 text-warning-foreground" aria-hidden />
            Seu teste grátis {when}
          </AlertDialogTitle>
          <AlertDialogDescription>
            O teste vai até {DAY.format(status.endsAt)}. Depois disso, só as telas da conta e do
            plano ficam abertas até você assinar. Assine agora para continuar sem interrupção: seus
            dados e integrações continuam como estão.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Agora não</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              close()
              void navigate(PLAN_PATH)
            }}
          >
            Ver planos
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
