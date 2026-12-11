import { LoaderCircle, MailWarning } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import { needsEmailConfirmation } from './account-recovery'
import { authApi } from './auth-api'
import { useAuth } from './use-auth'

/** Aviso no topo do painel enquanto o e-mail do usuário não for confirmado. */
export function EmailConfirmationBanner() {
  const { me } = useAuth()
  const [sending, setSending] = useState(false)
  if (!me || !needsEmailConfirmation(me.user)) return null

  async function resend() {
    setSending(true)
    try {
      await authApi.resendVerification()
      toast.success('E-mail enviado', {
        description: `Abra o link que enviamos para ${me?.user.email}.`,
      })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível enviar agora.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Alert className="mb-6">
      <MailWarning />
      <AlertDescription className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span>
          Confirme seu e-mail <strong className="text-foreground">{me.user.email}</strong> pelo link
          que enviamos. É por ele que você recupera a senha.
        </span>
        <Button size="sm" variant="outline" onClick={() => void resend()} disabled={sending}>
          {sending && <LoaderCircle className="animate-spin" />}
          Reenviar e-mail
        </Button>
      </AlertDescription>
    </Alert>
  )
}
