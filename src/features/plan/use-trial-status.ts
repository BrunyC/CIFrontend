import { useEffect, useState } from 'react'
import { useAuth } from '@/features/auth/use-auth'
import { trialStatus, type TrialStatus } from './plan'

/** Maior espera aceita pelo setTimeout (~24 dias); além disso, confere de novo depois. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1

/**
 * Situação do teste da empresa logada. Atualiza sozinha no instante em que o
 * teste acaba, para a tela travar mesmo com o painel aberto.
 */
export function useTrialStatus(): TrialStatus {
  const { me } = useAuth()
  const trialEndsAt = me?.tenant.trialEndsAt ?? null
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!trialEndsAt) return
    const left = new Date(trialEndsAt).getTime() - Date.now()
    if (left <= 0) return
    const timer = setTimeout(() => setNow(Date.now()), Math.min(left + 500, MAX_TIMEOUT_MS))
    return () => clearTimeout(timer)
  }, [trialEndsAt, now])
  return trialStatus(trialEndsAt, now)
}
