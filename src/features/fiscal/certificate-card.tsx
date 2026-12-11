import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileKey, LoaderCircle, ShieldCheck, TriangleAlert, Upload } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useCan } from '@/features/auth/permissions'
import {
  companyApi,
  type CompanyProfile,
  type NfeCertificateSummary,
} from '@/features/company/company-api'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  certificateFileProblem,
  certificateStatus,
  fileToBase64,
  formatCnpj,
  type CertificateStatus,
} from './certificate'

const companyKey = ['company'] as const
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })

/** Certificado digital A1 da empresa: enviar, ver a validade, trocar e remover. */
export function CertificateCard() {
  const query = useQuery({
    queryKey: companyKey,
    queryFn: ({ signal }) => companyApi.get(signal),
  })

  if (query.isError) {
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertDescription>
          {query.error instanceof ApiError
            ? query.error.message
            : 'Não foi possível carregar o certificado.'}
        </AlertDescription>
      </Alert>
    )
  }
  if (!query.data) return <Skeleton className="h-64 w-full" />
  return <CertificatePanel company={query.data} />
}

function CertificatePanel({ company }: { company: CompanyProfile }) {
  const queryClient = useQueryClient()
  const canEdit = useCan('company.edit')
  const [replacing, setReplacing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const certificate = company.certificate

  function saved(next: NfeCertificateSummary | null) {
    queryClient.setQueryData<CompanyProfile>(companyKey, (old) =>
      old ? { ...old, certificate: next } : old,
    )
    void queryClient.invalidateQueries({ queryKey: ['nfe-pending'] })
  }

  const remove = useMutation({
    mutationFn: () => companyApi.removeCertificate(),
    onSuccess: () => {
      saved(null)
      setRemoving(false)
      toast.success('Certificado removido.')
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível remover agora.'),
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileKey className="size-4" aria-hidden />
          Certificado digital A1
        </CardTitle>
        <CardDescription>
          Assina as notas em nome da empresa. É o arquivo .pfx ou .p12 do e-CNPJ, com a senha dele.
          Fica guardado cifrado; o arquivo e a senha nunca voltam para a tela.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {certificate && <CertificateDetails certificate={certificate} />}

        {!canEdit ? (
          !certificate && (
            <p className="text-sm text-muted-foreground">
              Nenhum certificado enviado. Só o proprietário e os administradores enviam o
              certificado.
            </p>
          )
        ) : certificate && !replacing ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setReplacing(true)}>
              <Upload />
              Trocar certificado
            </Button>
            <Button variant="ghost" className="text-destructive" onClick={() => setRemoving(true)}>
              Remover
            </Button>
          </div>
        ) : (
          <UploadForm
            company={company}
            onCancel={certificate ? () => setReplacing(false) : undefined}
            onSaved={(next) => {
              saved(next)
              setReplacing(false)
            }}
          />
        )}
      </CardContent>

      <AlertDialog open={removing} onOpenChange={(open) => !remove.isPending && setRemoving(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover o certificado?</AlertDialogTitle>
            <AlertDialogDescription>
              Sem o certificado a plataforma não consegue assinar notas da empresa. Você pode enviar
              outro quando quiser.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={remove.isPending}
              onClick={(e) => {
                e.preventDefault()
                remove.mutate()
              }}
            >
              {remove.isPending && <LoaderCircle className="animate-spin" />}
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

function CertificateDetails({ certificate }: { certificate: NfeCertificateSummary }) {
  const status = certificateStatus(certificate)
  return (
    <div className="space-y-3">
      {status.state !== 'valid' && (
        <Alert variant={status.state === 'expired' ? 'destructive' : 'default'}>
          <TriangleAlert />
          <AlertDescription>
            {status.state === 'expired'
              ? 'O certificado venceu: as notas não podem ser assinadas. Renove com a certificadora e envie o novo.'
              : `O certificado vence em ${daysLabel(status.daysLeft)}. Renove com a certificadora e envie o novo antes disso.`}
          </AlertDescription>
        </Alert>
      )}
      <dl className="grid gap-x-6 gap-y-3 rounded-lg border p-4 text-sm sm:grid-cols-2">
        <Item label="Titular" className="sm:col-span-2">
          {certificate.subject}
        </Item>
        <Item label="CNPJ">
          <span className="font-mono">{formatCnpj(certificate.document)}</span>
        </Item>
        <Item label="Emitido por">{certificate.issuer || '—'}</Item>
        <Item label="Válido até">
          <span className="flex flex-wrap items-center gap-2">
            {dateFormat.format(new Date(certificate.notAfter))}
            <StatusBadge status={status} />
          </span>
        </Item>
        <Item label="Enviado em">{dateFormat.format(new Date(certificate.uploadedAt))}</Item>
      </dl>
    </div>
  )
}

function Item({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words font-medium">{children}</dd>
    </div>
  )
}

function daysLabel(days: number): string {
  return days <= 1 ? '1 dia' : `${days} dias`
}

function StatusBadge({ status }: { status: CertificateStatus }) {
  if (status.state === 'expired') {
    return (
      <Badge variant="outline" className="border-destructive/50 text-destructive">
        Vencido
      </Badge>
    )
  }
  if (status.state === 'expiring') {
    return (
      <Badge variant="outline" className="border-warning/50 text-warning">
        Vence em {daysLabel(status.daysLeft)}
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="border-success/50 text-success">
      <ShieldCheck aria-hidden />
      Válido
    </Badge>
  )
}

function UploadForm({
  company,
  onCancel,
  onSaved,
}: {
  company: CompanyProfile
  onCancel?: () => void
  onSaved: (certificate: NfeCertificateSummary) => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Escolha o arquivo do certificado')
      return companyApi.uploadCertificate({ file: await fileToBase64(file), password })
    },
    onSuccess: (certificate) => {
      setPassword('')
      toast.success('Certificado guardado.')
      onSaved(certificate)
    },
    onError: (err) =>
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Não foi possível enviar agora.',
      ),
  })

  const noCnpj = company.document?.length !== 14

  function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const problem = file ? certificateFileProblem(file) : 'Escolha o arquivo do certificado'
    if (problem) return setError(problem)
    if (!password) return setError('Digite a senha do certificado')
    upload.mutate()
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {noCnpj && (
        <Alert>
          <TriangleAlert />
          <AlertDescription>
            Cadastre o CNPJ em Dados da empresa antes: o certificado precisa ser do mesmo CNPJ.
          </AlertDescription>
        </Alert>
      )}
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="certificate-file">Arquivo do certificado</FieldLabel>
          <Input
            id="certificate-file"
            type="file"
            accept=".pfx,.p12,application/x-pkcs12"
            onChange={(e) => {
              setError(null)
              setFile(e.target.files?.[0] ?? null)
            }}
          />
          <FieldDescription>.pfx ou .p12, exportado com a chave privada.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="certificate-password">Senha do certificado</FieldLabel>
          <Input
            id="certificate-password"
            type="password"
            autoComplete="off"
            value={password}
            onChange={(e) => {
              setError(null)
              setPassword(e.target.value)
            }}
          />
          <FieldDescription>A mesma usada para instalar o certificado.</FieldDescription>
        </Field>
      </FieldGroup>
      {error && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={upload.isPending || noCnpj}>
          {upload.isPending ? <LoaderCircle className="animate-spin" /> : <Upload />}
          Enviar certificado
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={upload.isPending}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  )
}
