import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, Lock, LockOpen, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useCan } from '@/features/auth/permissions'
import { ApiError } from '@/lib/api'
import { dateTime } from '@/lib/dates'
import { formatAccessKey, normalizeReason } from './invoice'
import {
  companyHeld,
  HOLD_TEXT_MAX,
  HOLD_TEXT_MIN,
  holdInput,
  holdTitle,
  keyDigits,
  textValid,
} from './retention-holds'
import { retentionHoldKeys, retentionHoldsApi, type RetentionHold } from './retention-holds-api'

/**
 * Bloqueios de exclusão: NF-e (ou a empresa toda) ligada a fiscalização,
 * processo, auditoria, pendência ou discussão judicial fica guardada até a
 * empresa liberar, mesmo depois do prazo de 5 anos.
 */
export function RetentionHoldsTab() {
  const canEdit = useCan('company.edit')
  const [creating, setCreating] = useState(false)
  const query = useQuery({
    queryKey: retentionHoldKeys.all,
    queryFn: ({ signal }) => retentionHoldsApi.list(signal),
    enabled: canEdit,
  })
  const items = query.data?.items
  const active = items?.filter((h) => h.active) ?? []
  const released = items?.filter((h) => !h.active) ?? []

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bloqueios de exclusão</CardTitle>
        <CardDescription>
          A lei manda guardar as notas por 5 anos. Nota ligada a fiscalização, processo, auditoria,
          pendência ou discussão judicial precisa ficar guardada até a resolução definitiva:
          bloqueie aqui a NF-e (pela chave de acesso) ou a empresa toda, e libere quando resolver.
          Enquanto bloqueada, nada dela é apagado, nem depois de encerrar a conta.
        </CardDescription>
        {canEdit && (
          <CardAction>
            <Button onClick={() => setCreating(true)}>
              <Lock />
              Bloquear
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {!canEdit ? (
          <Alert>
            <ShieldCheck />
            <AlertDescription>
              Só quem pode alterar os dados da empresa vê e marca os bloqueios.
            </AlertDescription>
          </Alert>
        ) : query.isError ? (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>
              {query.error instanceof ApiError
                ? query.error.message
                : 'Não foi possível carregar os bloqueios.'}
            </AlertDescription>
          </Alert>
        ) : !items ? (
          <Skeleton className="h-20 w-full" />
        ) : (
          <>
            {companyHeld(items) && (
              <Alert>
                <Lock />
                <AlertDescription>
                  A empresa toda está bloqueada: nenhum documento é apagado até a liberação.
                </AlertDescription>
              </Alert>
            )}
            {active.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum bloqueio ativo.</p>
            ) : (
              <ul className="divide-y">
                {active.map((h) => (
                  <HoldRow key={h.id} hold={h} />
                ))}
              </ul>
            )}
            {released.length > 0 && (
              <div className="space-y-1">
                <p className="text-sm font-medium">Liberados</p>
                <ul className="divide-y">
                  {released.map((h) => (
                    <HoldRow key={h.id} hold={h} />
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </CardContent>
      {creating && <CreateHoldDialog onClose={() => setCreating(false)} />}
    </Card>
  )
}

function HoldRow({ hold }: { hold: RetentionHold }) {
  const [releasing, setReleasing] = useState(false)
  return (
    <li className="space-y-1 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">{holdTitle(hold)}</span>
        <Badge variant={hold.active ? 'secondary' : 'outline'}>
          {hold.active ? 'Bloqueado' : 'Liberado'}
        </Badge>
        <span className="text-muted-foreground">
          desde {dateTime.format(new Date(hold.createdAt))}
          {hold.releasedAt && <> · liberado em {dateTime.format(new Date(hold.releasedAt))}</>}
        </span>
        {hold.active && (
          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setReleasing(true)}>
            <LockOpen />
            Liberar
          </Button>
        )}
      </div>
      {hold.document && (
        <p className="font-mono text-xs text-muted-foreground">
          {formatAccessKey(hold.document.accessKey)}
        </p>
      )}
      <p className="text-muted-foreground">Motivo: {hold.reason}</p>
      {hold.releaseNote && <p className="text-muted-foreground">Resolução: {hold.releaseNote}</p>}
      {releasing && <ReleaseHoldDialog hold={hold} onClose={() => setReleasing(false)} />}
    </li>
  )
}

function TextField({
  id,
  label,
  placeholder,
  value,
  onChange,
}: {
  id: string
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}) {
  const length = normalizeReason(value).length
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        rows={3}
        maxLength={HOLD_TEXT_MAX}
        placeholder={placeholder}
        value={value}
        aria-invalid={length > 0 && !textValid(value)}
        onChange={(e) => onChange(e.target.value)}
      />
      <FieldDescription className="flex justify-between gap-2">
        <span>
          De {HOLD_TEXT_MIN} a {HOLD_TEXT_MAX} caracteres.
        </span>
        <span className="tabular-nums">
          {length}/{HOLD_TEXT_MAX}
        </span>
      </FieldDescription>
    </Field>
  )
}

function CreateHoldDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [scope, setScope] = useState<RetentionHold['scope']>('document')
  const [accessKey, setAccessKey] = useState('')
  const [reason, setReason] = useState('')
  const [sending, setSending] = useState(false)
  const input = holdInput(scope, accessKey, reason)
  const digits = keyDigits(accessKey).length

  async function submit() {
    if (!input) return
    setSending(true)
    try {
      await retentionHoldsApi.create(input)
      toast.success(scope === 'company' ? 'Empresa toda bloqueada.' : 'NF-e bloqueada.')
      void queryClient.invalidateQueries({ queryKey: retentionHoldKeys.all })
      onClose()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível bloquear.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !sending && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Bloquear para exclusão</DialogTitle>
          <DialogDescription>
            O bloqueado não é apagado pela limpeza dos 5 anos até você liberar.
          </DialogDescription>
        </DialogHeader>
        <RadioGroup
          value={scope}
          onValueChange={(v) => setScope(v as RetentionHold['scope'])}
          className="grid gap-3 sm:grid-cols-2"
        >
          {(
            [
              [
                'document',
                'Uma NF-e',
                'Pela chave de acesso (venda, devolução ou devolução de compra).',
              ],
              ['company', 'A empresa toda', 'Todas as notas, inutilizações e pedidos guardados.'],
            ] as const
          ).map(([value, title, description]) => (
            <Label
              key={value}
              htmlFor={`hold-${value}`}
              className="flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-3 transition-colors hover:bg-accent has-data-[state=checked]:border-primary has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-primary"
            >
              <RadioGroupItem value={value} id={`hold-${value}`} className="mt-0.5" />
              <span className="space-y-1">
                <span className="block font-medium">{title}</span>
                <span className="block text-sm font-normal text-muted-foreground">
                  {description}
                </span>
              </span>
            </Label>
          ))}
        </RadioGroup>
        {scope === 'document' && (
          <Field>
            <FieldLabel htmlFor="hold-key">Chave de acesso</FieldLabel>
            <Input
              id="hold-key"
              inputMode="numeric"
              autoComplete="off"
              placeholder="44 dígitos (pode colar do DANFE, com espaços)"
              value={accessKey}
              aria-invalid={digits > 0 && digits !== 44}
              onChange={(e) => setAccessKey(e.target.value)}
            />
            <FieldDescription className="flex justify-between gap-2">
              <span>Está no DANFE e no XML da nota.</span>
              <span className="tabular-nums">{digits}/44</span>
            </FieldDescription>
          </Field>
        )}
        <TextField
          id="hold-reason"
          label="Motivo"
          placeholder="Ex.: fiscalização da SEFAZ sobre as vendas de 2026 (auto de início nº ...)"
          value={reason}
          onChange={setReason}
        />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={sending}>
            Voltar
          </Button>
          <Button disabled={!input || sending} onClick={() => void submit()}>
            {sending && <LoaderCircle className="animate-spin" />}
            Bloquear
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ReleaseHoldDialog({ hold, onClose }: { hold: RetentionHold; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)

  async function submit() {
    setSending(true)
    try {
      await retentionHoldsApi.release(hold.id, normalizeReason(note))
      toast.success('Bloqueio liberado.')
      onClose()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível liberar.')
    } finally {
      setSending(false)
      void queryClient.invalidateQueries({ queryKey: retentionHoldKeys.all })
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !sending && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Liberar o bloqueio: {holdTitle(hold)}</DialogTitle>
          <DialogDescription>
            Libere só depois da resolução definitiva. Liberado, o que já passou do prazo de 5 anos
            pode ser apagado na próxima limpeza.
          </DialogDescription>
        </DialogHeader>
        <TextField
          id="hold-note"
          label="Como foi resolvido"
          placeholder="Ex.: fiscalização encerrada sem autuação em 10/03/2027"
          value={note}
          onChange={setNote}
        />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={sending}>
            Voltar
          </Button>
          <Button disabled={!textValid(note) || sending} onClick={() => void submit()}>
            {sending && <LoaderCircle className="animate-spin" />}
            Liberar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
