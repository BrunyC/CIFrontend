import { CircleAlert, Download, LoaderCircle, TriangleAlert } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'
import { ApiError } from '@/lib/api'
import { useAuth } from '@/features/auth/use-auth'
import { downloadBase64 } from '@/features/shipping/shipping'
import { confirmsCompanyName, deletionDateLabel } from './company'
import { companyApi } from './company-api'

/**
 * Direitos do titular (LGPD): baixar todos os dados da conta e encerrá-la.
 * Exportar: dono e administradores. Encerrar: só o dono.
 */
export function AccountDataSection({ companyName }: { companyName: string }) {
  const { me } = useAuth()
  const role = me?.user.role
  if (role !== 'owner' && role !== 'admin') return null

  return (
    <div className="space-y-6">
      <ExportCard />
      {role === 'owner' && <CloseAccountCard companyName={companyName} />}
    </div>
  )
}

function ExportCard() {
  const [downloading, setDownloading] = useState(false)

  async function download() {
    setDownloading(true)
    try {
      const file = await companyApi.exportData()
      downloadBase64({
        filename: file.fileName,
        contentType: file.contentType,
        base64: file.base64,
      })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível exportar os dados.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Exportar dados da conta</CardTitle>
        <CardDescription>
          Um arquivo ZIP com planilhas (produtos, estoque, pedidos, clientes, anúncios e equipe) e
          um arquivo com todos os dados. Os XML das notas fiscais ficam em Nota fiscal › Exportar
          XML.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button type="button" variant="outline" onClick={download} disabled={downloading}>
          {downloading ? <LoaderCircle className="animate-spin" /> : <Download />}
          {downloading ? 'Preparando o arquivo…' : 'Baixar meus dados'}
        </Button>
      </CardContent>
    </Card>
  )
}

function CloseAccountCard({ companyName }: { companyName: string }) {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [typedName, setTypedName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const nameOk = confirmsCompanyName(typedName, companyName)

  function changeOpen(next: boolean) {
    if (closing) return
    setOpen(next)
    if (!next) {
      setPassword('')
      setTypedName('')
      setError(null)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!nameOk || !password) return
    setClosing(true)
    setError(null)
    try {
      const { deletionScheduledAt } = await companyApi.close({ password, companyName: typedName })
      toast.success(
        `Conta encerrada. Os dados serão apagados em ${deletionDateLabel(deletionScheduledAt)}.`,
        { duration: 15_000 },
      )
      // O servidor já encerrou as sessões; aqui só limpa o navegador.
      await logout().catch(() => undefined)
      navigate('/login', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível encerrar a conta.')
      setClosing(false)
    }
  }

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle>Encerrar conta</CardTitle>
        <CardDescription>
          Corta o acesso de toda a equipe na hora e desconecta os canais. Depois de 30 dias, apaga
          produtos, estoque, pedidos e clientes. Seus anúncios continuam no Mercado Livre.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button type="button" variant="destructive" onClick={() => setOpen(true)}>
          Encerrar conta
        </Button>
      </CardContent>

      <AlertDialog open={open} onOpenChange={changeOpen}>
        <AlertDialogContent>
          <form onSubmit={submit} className="space-y-4">
            <AlertDialogHeader>
              <AlertDialogTitle>Encerrar a conta de {companyName}?</AlertDialogTitle>
              <AlertDialogDescription>
                Ninguém da equipe consegue mais entrar. Em 30 dias os dados são apagados e não dá
                para recuperar. Até lá, só o suporte consegue reabrir a conta.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <Alert>
              <TriangleAlert />
              <AlertDescription>
                Baixe seus dados antes, em “Exportar dados da conta”, se quiser guardar uma cópia.
              </AlertDescription>
            </Alert>

            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="close-company-name">Nome da loja</FieldLabel>
                <Input
                  id="close-company-name"
                  name="confirm-company-name"
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                  autoComplete="off"
                  // Gerenciadores de senha (1Password, LastPass, Bitwarden) não preenchem.
                  data-1p-ignore
                  data-lpignore="true"
                  data-bwignore
                  maxLength={200}
                />
                <FieldDescription>
                  Digite <strong>{companyName}</strong> para confirmar.
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="close-password">Sua senha</FieldLabel>
                <PasswordInput
                  id="close-password"
                  name="confirm-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  // Não é um login: com "new-password" o navegador não preenche a senha
                  // salva (nem o e-mail no campo de cima).
                  autoComplete="new-password"
                  maxLength={200}
                />
              </Field>
            </FieldGroup>

            {error && (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <AlertDialogFooter>
              <AlertDialogCancel type="button" disabled={closing}>
                Cancelar
              </AlertDialogCancel>
              <Button
                type="submit"
                variant="destructive"
                disabled={!nameOk || !password || closing}
              >
                {closing && <LoaderCircle className="animate-spin" />}
                Encerrar conta
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
