import { useQuery } from '@tanstack/react-query'
import { Copy, LoaderCircle, Mail, MessageCircle, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { supportApi, supportKeys } from './support-api'
import { emailLink, whatsappLink } from './support-message'

/** "Falar com o suporte": código de atendimento e mensagem pronta. */
export function SupportDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const query = useQuery({
    queryKey: supportKeys.contact,
    queryFn: ({ signal }) => supportApi.contact(signal),
    enabled: open,
    staleTime: 5 * 60_000,
  })
  const contact = query.data
  const wa = contact && whatsappLink(contact)
  const mail = contact && emailLink(contact)

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code)
      toast.success('Código copiado')
    } catch {
      toast.error('Não foi possível copiar. Selecione o código e copie manualmente.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Falar com o suporte</DialogTitle>
          <DialogDescription>
            A mensagem já vai com o código de atendimento da sua empresa: assim identificamos a
            conta sem precisar de mais dados.
          </DialogDescription>
        </DialogHeader>

        {query.isPending ? (
          <div className="flex justify-center py-6">
            <LoaderCircle
              className="size-5 animate-spin text-muted-foreground"
              aria-label="Carregando"
            />
          </div>
        ) : query.isError || !contact ? (
          <p className="text-sm text-destructive">
            Não foi possível carregar o código de atendimento. Tente de novo em instantes.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">Código de atendimento</p>
                  <p className="font-mono text-lg font-semibold tracking-wider">{contact.code}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void copy(contact.code)}>
                  <Copy />
                  Copiar
                </Button>
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                Plano {contact.planName}
                {contact.priority && (
                  <Badge variant="secondary" className="gap-1">
                    <Zap className="size-3" aria-hidden />
                    Atendimento prioritário
                  </Badge>
                )}
              </p>
            </div>

            {wa || mail ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {wa && (
                  <Button asChild>
                    <a href={wa} target="_blank" rel="noopener noreferrer">
                      <MessageCircle />
                      WhatsApp
                    </a>
                  </Button>
                )}
                {mail && (
                  <Button asChild variant="outline">
                    <a href={mail}>
                      <Mail />
                      E-mail
                    </a>
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Os canais de atendimento ainda estão sendo configurados. Informe o código acima
                quando falar com a gente.
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
