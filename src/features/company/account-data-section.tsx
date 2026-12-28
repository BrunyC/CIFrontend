import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert, Download, FileArchive, LoaderCircle, TriangleAlert } from 'lucide-react'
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
import {
  confirmsCompanyName,
  deletionDateLabel,
  exportSizeLabel,
  isExportActive,
  whenLabel,
} from './company'
import { companyApi, type DataExport } from './company-api'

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

const EXPORTS_KEY = ['company', 'data-exports'] as const
/** Enquanto gera, confere a cada poucos segundos. */
const EXPORT_POLL_MS = 3000

/** Salva o arquivo baixado com o nome dado. */
function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Exportação em segundo plano: o pedido entra na fila, a tela acompanha e,
 * pronto, o arquivo fica 7 dias para baixar (quem pediu também recebe um
 * e-mail). Contas grandes levam alguns minutos.
 */
function ExportCard() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: EXPORTS_KEY,
    queryFn: companyApi.dataExports,
    refetchInterval: (q) => (isExportActive(q.state.data?.[0]) ? EXPORT_POLL_MS : false),
  })
  const latest = query.data?.[0]
  const active = isExportActive(latest)

  const request = useMutation({
    mutationFn: companyApi.requestDataExport,
    onSuccess: (job) =>
      queryClient.setQueryData<DataExport[]>(EXPORTS_KEY, (old) => [
        job,
        ...(old ?? []).filter((e) => e.id !== job.id),
      ]),
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível pedir a exportação.'),
  })

  const [downloading, setDownloading] = useState(false)
  async function download(job: DataExport) {
    setDownloading(true)
    try {
      const file = await companyApi.downloadDataExport(job.id)
      saveFile(file.blob, file.fileName ?? job.fileName ?? 'dados-da-conta.zip')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível baixar o arquivo.')
      // Venceu enquanto a tela estava aberta: atualiza a situação.
      void queryClient.invalidateQueries({ queryKey: EXPORTS_KEY })
    } finally {
      setDownloading(false)
    }
  }

  const requestButton = (label: string) => (
    <Button
      type="button"
      variant="outline"
      onClick={() => request.mutate()}
      disabled={request.isPending || active}
    >
      {request.isPending ? <LoaderCircle className="animate-spin" /> : <FileArchive />}
      {label}
    </Button>
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Exportar dados da conta</CardTitle>
        <CardDescription>
          Um arquivo ZIP com planilhas (produtos, estoque, pedidos, clientes, anúncios e equipe) e
          todos os dados no formato completo. Os XML das notas fiscais ficam em Nota fiscal ›
          Exportar XML.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {active && (
          <p className="flex items-center gap-2 text-sm" role="status">
            <LoaderCircle className="size-4 animate-spin" />
            Preparando o arquivo. Pode sair desta tela: você recebe um e-mail quando ficar pronto.
          </p>
        )}

        {latest?.status === 'ready' && (
          <div className="space-y-3">
            <p className="text-sm">
              Arquivo de {whenLabel(latest.requestedAt)}
              {latest.size !== null && <> ({exportSizeLabel(latest.size)})</>} pronto.
              {latest.expiresAt && (
                <span className="text-muted-foreground">
                  {' '}
                  Disponível até {whenLabel(latest.expiresAt)}.
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => download(latest)} disabled={downloading}>
                {downloading ? <LoaderCircle className="animate-spin" /> : <Download />}
                {downloading ? 'Baixando…' : 'Baixar arquivo'}
              </Button>
              {requestButton('Gerar um novo')}
            </div>
          </div>
        )}

        {latest?.status === 'failed' && (
          <>
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>
                {latest.error ?? 'Não foi possível gerar o arquivo.'}
              </AlertDescription>
            </Alert>
            {requestButton('Pedir de novo')}
          </>
        )}

        {latest?.status === 'expired' && (
          <p className="text-sm text-muted-foreground">
            O arquivo de {whenLabel(latest.requestedAt)} venceu e foi apagado.
          </p>
        )}

        {(!latest || latest.status === 'expired') && requestButton('Preparar meus dados')}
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
          usuários, produtos, estoque, clientes e conexões. Ficam só os dados que a lei manda
          guardar (notas fiscais, pedidos com nota ou compra concluída e o cadastro mínimo da
          empresa), que são apagados quando o prazo fiscal de 5 anos termina. Seus anúncios
          continuam no Mercado Livre.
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
                Ninguém da equipe consegue mais entrar. Até lá, só o suporte consegue reabrir a
                conta.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>
                <strong className="text-foreground">Em 30 dias</strong> apagamos usuários, produtos,
                estoque, clientes, conexões com os canais e com o Bling e as configurações. Depois
                disso não dá para recuperar.
              </li>
              <li>
                <strong className="text-foreground">Ficam guardados</strong> só os dados que a lei
                manda: notas fiscais e seus arquivos, pedidos com nota ou compra concluída (com os
                dados do comprador que a lei exige) e o cadastro mínimo da empresa (razão social,
                CNPJ e inscrição estadual).
              </li>
              <li>
                <strong className="text-foreground">Depois de 5 anos</strong> (prazo fiscal, contado
                de 1º de janeiro do ano seguinte ao de cada nota) esses dados também são apagados,
                por último o cadastro da empresa. Documento com bloqueio de exclusão fica até a
                situação ser resolvida.
              </li>
              <li>Você recebe um e-mail com este resumo.</li>
            </ul>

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
