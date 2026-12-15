import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CalendarClock,
  HandCoins,
  LoaderCircle,
  Paperclip,
  Scale,
  Send,
  Truck,
  Undo2,
  X,
} from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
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
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useCan } from '@/features/auth/permissions'
import { ApiError } from '@/lib/api'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { prepareClaimFile } from './claim-file'
import {
  CLAIM_FILE_ACCEPT,
  CLAIM_MESSAGE_MAX_LENGTH,
  SELLER_ACTIONS,
  canDo,
  claimMessageProblem,
  messageReceiver,
} from './claims'
import {
  messagesApi,
  type ClaimDetail,
  type ClaimView,
  type ShippingEvidenceInput,
  type ShippingMethod,
} from './messages-api'
import { claimKeys } from './use-messages'

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback
}

/** Depois de agir: guarda a reclamação devolvida e atualiza listas e selos. */
function useClaimAction<T>(
  claimId: string,
  run: (input: T) => Promise<ClaimDetail>,
  success: string,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: run,
    onSuccess: (detail) => {
      queryClient.setQueryData(claimKeys.detail(claimId), detail)
      void queryClient.invalidateQueries({ queryKey: claimKeys.all })
      toast.success(success)
    },
    onError: (err) => {
      toast.error(errorMessage(err, 'Não foi possível concluir no Mercado Livre'))
      void queryClient.invalidateQueries({ queryKey: claimKeys.all })
    },
  })
}

/** Botões das ações que o ML libera agora para o vendedor. */
export function ClaimActions({ claim }: { claim: ClaimView }) {
  const canMoney = useCan('orders.cancel')
  const [open, setOpen] = useState<
    'refund' | 'partial' | 'return' | 'dispute' | 'evidence' | 'promise' | null
  >(null)
  const close = () => setOpen(null)

  const actions: Array<{
    key: Exclude<typeof open, null>
    action: string
    label: string
    icon: ReactNode
    money?: boolean
  }> = [
    {
      key: 'evidence',
      action: SELLER_ACTIONS.shippingEvidence,
      label: 'Informar envio',
      icon: <Truck />,
    },
    {
      key: 'promise',
      action: SELLER_ACTIONS.shippingPromise,
      label: 'Prometer data de envio',
      icon: <CalendarClock />,
    },
    {
      key: 'partial',
      action: SELLER_ACTIONS.partialRefund,
      label: 'Oferecer reembolso parcial',
      icon: <HandCoins />,
      money: true,
    },
    {
      key: 'return',
      action: SELLER_ACTIONS.allowReturn,
      label: 'Aceitar devolução',
      icon: <Undo2 />,
      money: true,
    },
    {
      key: 'refund',
      action: SELLER_ACTIONS.refund,
      label: 'Devolver o dinheiro',
      icon: <HandCoins />,
      money: true,
    },
    {
      key: 'dispute',
      action: SELLER_ACTIONS.openDispute,
      label: 'Pedir mediação do ML',
      icon: <Scale />,
    },
  ]
  const available = actions.filter((a) => canDo(claim, a.action))
  if (available.length === 0) return null

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {available.map((a) => (
          <Button
            key={a.key}
            variant={a.key === 'refund' ? 'destructive' : 'outline'}
            size="sm"
            disabled={a.money && !canMoney}
            title={
              a.money && !canMoney
                ? 'Você não tem permissão para devolver dinheiro ao cliente'
                : undefined
            }
            onClick={() => setOpen(a.key)}
          >
            {a.icon}
            {a.label}
          </Button>
        ))}
      </div>

      <ConfirmAction
        open={open === 'refund'}
        onClose={close}
        claimId={claim.id}
        title="Devolver todo o dinheiro ao comprador?"
        description="O Mercado Livre devolve o valor da compra ao comprador e encerra a reclamação. Não dá para desfazer."
        confirm="Devolver o dinheiro"
        run={() => messagesApi.claimRefund(claim.id)}
        success="Dinheiro devolvido ao comprador"
        destructive
      />
      <ConfirmAction
        open={open === 'return'}
        onClose={close}
        claimId={claim.id}
        title="Aceitar a devolução?"
        description="O Mercado Livre gera a etiqueta para o comprador devolver o produto. O dinheiro volta ao comprador quando a devolução for despachada ou entregue."
        confirm="Aceitar devolução"
        run={() => messagesApi.claimAllowReturn(claim.id)}
        success="Devolução aceita"
      />
      <ConfirmAction
        open={open === 'dispute'}
        onClose={close}
        claimId={claim.id}
        title="Pedir mediação do Mercado Livre?"
        description="Um representante do Mercado Livre passa a decidir. A partir daí você só fala com o mediador, não mais com o comprador."
        confirm="Pedir mediação"
        run={() => messagesApi.claimDispute(claim.id)}
        success="Mediação pedida"
      />
      {open === 'partial' && <PartialRefundDialog claimId={claim.id} onClose={close} />}
      {open === 'evidence' && <ShippingEvidenceDialog claimId={claim.id} onClose={close} />}
      {open === 'promise' && <ShippingPromiseDialog claimId={claim.id} onClose={close} />}
    </>
  )
}

function ConfirmAction({
  open,
  onClose,
  claimId,
  title,
  description,
  confirm,
  run,
  success,
  destructive,
}: {
  open: boolean
  onClose: () => void
  claimId: string
  title: string
  description: string
  confirm: string
  run: () => Promise<ClaimDetail>
  success: string
  destructive?: boolean
}) {
  const action = useClaimAction<void>(claimId, run, success)
  return (
    <AlertDialog open={open} onOpenChange={(v) => !v && !action.isPending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={action.isPending}>Voltar</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? 'destructive' : 'default'}
            disabled={action.isPending}
            onClick={(e) => {
              e.preventDefault()
              action.mutate(undefined, { onSuccess: onClose })
            }}
          >
            {action.isPending && <LoaderCircle className="animate-spin" />}
            {confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function PartialRefundDialog({ claimId, onClose }: { claimId: string; onClose: () => void }) {
  const offers = useQuery({
    queryKey: [...claimKeys.detail(claimId), 'partial-refund'],
    queryFn: ({ signal }) => messagesApi.claimPartialRefundOffers(claimId, signal),
    staleTime: 0,
  })
  const [choice, setChoice] = useState<string>('')
  const action = useClaimAction<number>(
    claimId,
    (pct) => messagesApi.claimPartialRefund(claimId, pct),
    'Oferta de reembolso parcial enviada ao comprador',
  )
  const list = offers.data?.offers ?? []

  return (
    <Dialog open onOpenChange={(v) => !v && !action.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Oferecer reembolso parcial</DialogTitle>
          <DialogDescription>
            O comprador fica com o produto e recebe parte do dinheiro de volta, se aceitar. Se
            recusar, ele pode pedir a mediação do Mercado Livre.
          </DialogDescription>
        </DialogHeader>
        {offers.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {errorMessage(offers.error, 'Não foi possível ler as opções no Mercado Livre')}
            </AlertDescription>
          </Alert>
        ) : offers.isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : list.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            O Mercado Livre não ofereceu percentuais para esta reclamação.
          </p>
        ) : (
          <RadioGroup value={choice} onValueChange={setChoice} className="grid grid-cols-2 gap-2">
            {list.map((o) => {
              const id = `pct-${o.percentage}`
              return (
                <Label
                  key={o.percentage}
                  htmlFor={id}
                  className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 font-normal"
                >
                  <RadioGroupItem value={String(o.percentage)} id={id} />
                  <span className="font-medium">{o.percentage}%</span>
                  <span className="ml-auto tabular-nums text-muted-foreground">
                    {formatMoney(o.amount)}
                  </span>
                </Label>
              )
            })}
          </RadioGroup>
        )}
        {offers.data?.suggestedMax !== null && offers.data?.suggestedMax !== undefined && (
          <p className="text-sm text-muted-foreground">
            O Mercado Livre sugere oferecer até {offers.data.suggestedMax}%.
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={action.isPending}>
            Voltar
          </Button>
          <Button
            disabled={!choice || action.isPending}
            onClick={() => action.mutate(Number(choice), { onSuccess: onClose })}
          >
            {action.isPending && <LoaderCircle className="animate-spin" />}
            Oferecer {choice && `${choice}%`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const METHODS: Array<{ value: ShippingMethod; label: string }> = [
  { value: 'mail', label: 'Correios' },
  { value: 'entrusted', label: 'Transportadora' },
  { value: 'personal_delivery', label: 'Entrega em mãos' },
  { value: 'email', label: 'Por e-mail (produto digital)' },
]

function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

function ShippingEvidenceDialog({ claimId, onClose }: { claimId: string; onClose: () => void }) {
  const [form, setForm] = useState<ShippingEvidenceInput>({
    shippingMethod: 'mail',
    shippingCompanyName: 'Correios',
    dateShipped: '',
  })
  const files = useClaimFiles(claimId, 'evidence')
  const action = useClaimAction<ShippingEvidenceInput>(
    claimId,
    (input) => messagesApi.claimShippingEvidence(claimId, input),
    'Comprovante de envio enviado',
  )
  const set = (changes: Partial<ShippingEvidenceInput>) => setForm((f) => ({ ...f, ...changes }))
  const m = form.shippingMethod
  const field = (key: keyof ShippingEvidenceInput, label: string, props: object = {}) => (
    <div className="space-y-1">
      <Label htmlFor={`ev-${key}`}>{label}</Label>
      <Input
        id={`ev-${key}`}
        value={(form[key] as string | undefined) ?? ''}
        onChange={(e) => set({ [key]: e.target.value })}
        {...props}
      />
    </div>
  )

  return (
    <Dialog open onOpenChange={(v) => !v && !action.isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Informar o envio do produto</DialogTitle>
          <DialogDescription>
            Mostra ao Mercado Livre que o produto foi enviado. Confira tudo antes: depois de
            enviado, o comprovante não pode ser corrigido.
          </DialogDescription>
        </DialogHeader>
        <RadioGroup
          value={m}
          onValueChange={(v) =>
            set({
              shippingMethod: v as ShippingMethod,
              shippingCompanyName: v === 'mail' ? 'Correios' : '',
            })
          }
          className="grid grid-cols-2 gap-2"
        >
          {METHODS.map((o) => (
            <Label
              key={o.value}
              htmlFor={`m-${o.value}`}
              className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 font-normal"
            >
              <RadioGroupItem value={o.value} id={`m-${o.value}`} />
              {o.label}
            </Label>
          ))}
        </RadioGroup>
        <div className="grid gap-3 sm:grid-cols-2">
          {(m === 'mail' || m === 'entrusted') &&
            field('shippingCompanyName', m === 'mail' ? 'Enviado por' : 'Transportadora')}
          {m !== 'personal_delivery' &&
            field('dateShipped', 'Data do envio', { type: 'date', max: today() })}
          {(m === 'mail' || m === 'entrusted') &&
            field('trackingNumber', 'Código de rastreio (opcional)')}
          {m === 'entrusted' && field('destinationAgency', 'Agência de destino')}
          {m === 'entrusted' && field('receiverName', 'Quem recebeu')}
          {m === 'entrusted' && field('receiverId', 'Documento de quem recebeu (opcional)')}
          {m === 'personal_delivery' &&
            field('dateDelivered', 'Data da entrega (opcional)', { type: 'date', max: today() })}
          {m === 'email' && field('receiverEmail', 'E-mail para onde enviou', { type: 'email' })}
        </div>
        <FilePicker files={files} hint="Foto do comprovante (opcional): JPG, PNG ou PDF" />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={action.isPending}>
            Voltar
          </Button>
          <Button
            disabled={action.isPending || files.uploading}
            onClick={() =>
              action.mutate({ ...form, attachments: files.names }, { onSuccess: onClose })
            }
          >
            {action.isPending && <LoaderCircle className="animate-spin" />}
            Enviar comprovante
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ShippingPromiseDialog({ claimId, onClose }: { claimId: string; onClose: () => void }) {
  const [date, setDate] = useState('')
  const action = useClaimAction<string>(
    claimId,
    (d) => messagesApi.claimShippingPromise(claimId, d),
    'Data de envio informada',
  )
  return (
    <Dialog open onOpenChange={(v) => !v && !action.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Prometer a data de envio</DialogTitle>
          <DialogDescription>
            Avisa o comprador e o Mercado Livre de quando o produto vai sair. Cumpra a data: ela
            vale como compromisso na reclamação.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor="promise-date">Vai enviar em</Label>
          <Input
            id="promise-date"
            type="date"
            min={today()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={action.isPending}>
            Voltar
          </Button>
          <Button
            disabled={!date || action.isPending}
            onClick={() => action.mutate(date, { onSuccess: onClose })}
          >
            {action.isPending && <LoaderCircle className="animate-spin" />}
            Informar data
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface ClaimFiles {
  names: string[]
  items: Array<{ name: string; filename: string }>
  uploading: boolean
  add: (list: FileList | null) => void
  remove: (filename: string) => void
  clear: () => void
}

/** Anexos já enviados ao ML (o nome que o ML deu é o que vai na mensagem). */
function useClaimFiles(claimId: string, purpose: 'message' | 'evidence'): ClaimFiles {
  const [items, setItems] = useState<Array<{ name: string; filename: string }>>([])
  const [uploading, setUploading] = useState(false)

  async function add(list: FileList | null) {
    if (!list?.length) return
    setUploading(true)
    try {
      for (const file of Array.from(list).slice(0, 5 - items.length)) {
        try {
          const prepared = await prepareClaimFile(file)
          const { filename } = await messagesApi.uploadClaimFile(claimId, {
            purpose,
            ...prepared,
          })
          setItems((prev) => [...prev, { name: file.name, filename }])
        } catch (err) {
          toast.error(
            err instanceof ApiError || err instanceof Error
              ? err.message
              : `Não foi possível anexar "${file.name}"`,
          )
        }
      }
    } finally {
      setUploading(false)
    }
  }

  return {
    names: items.map((i) => i.filename),
    items,
    uploading,
    add: (list) => void add(list),
    remove: (filename) => setItems((prev) => prev.filter((i) => i.filename !== filename)),
    clear: () => setItems([]),
  }
}

function FilePicker({ files, hint }: { files: ClaimFiles; hint: string }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-2">
      <input
        ref={input}
        type="file"
        accept={CLAIM_FILE_ACCEPT}
        multiple
        className="hidden"
        onChange={(e) => {
          files.add(e.target.files)
          e.target.value = ''
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={files.uploading || files.items.length >= 5}
          onClick={() => input.current?.click()}
        >
          {files.uploading ? <LoaderCircle className="animate-spin" /> : <Paperclip />}
          Anexar
        </Button>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </div>
      {files.items.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.items.map((f) => (
            <li
              key={f.filename}
              className="inline-flex max-w-full items-center gap-1 rounded-md border px-2 py-0.5 text-sm"
            >
              <Paperclip className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{f.name}</span>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                aria-label={`Remover ${f.name}`}
                onClick={() => files.remove(f.filename)}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Responder na reclamação (ao comprador ou, na mediação, ao mediador). */
export function ClaimReplyForm({ claim }: { claim: ClaimView }) {
  const receiver = messageReceiver(claim)
  const [text, setText] = useState('')
  const [touched, setTouched] = useState(false)
  const files = useClaimFiles(claim.id, 'message')
  const send = useClaimAction<void>(
    claim.id,
    () => messagesApi.sendClaimMessage(claim.id, text.trim(), files.names),
    receiver === 'mediator' ? 'Mensagem enviada ao mediador' : 'Mensagem enviada ao comprador',
  )
  if (!receiver) return null
  const problem = claimMessageProblem(text)
  const fieldId = `claim-reply-${claim.id}`

  function submit() {
    setTouched(true)
    if (problem || send.isPending || files.uploading) return
    send.mutate(undefined, {
      onSuccess: () => {
        setText('')
        setTouched(false)
        files.clear()
      },
    })
  }

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <Label htmlFor={fieldId} className="text-sm">
        {receiver === 'mediator'
          ? 'Mensagem ao mediador do Mercado Livre'
          : 'Mensagem ao comprador'}
      </Label>
      <Textarea
        id={fieldId}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            submit()
          }
        }}
        placeholder="Escreva a mensagem (Ctrl+Enter envia)"
        rows={3}
        maxLength={CLAIM_MESSAGE_MAX_LENGTH}
        aria-invalid={touched && problem ? true : undefined}
        disabled={send.isPending}
      />
      <FilePicker files={files} hint="Fotos ou PDF (nota fiscal, comprovante), até 5" />
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={cn(
            'text-sm',
            touched && problem ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {touched && problem ? problem : `${text.trim().length}/${CLAIM_MESSAGE_MAX_LENGTH}`}
        </span>
        <Button
          type="submit"
          size="sm"
          className="ml-auto"
          disabled={send.isPending || files.uploading}
        >
          {send.isPending ? <LoaderCircle className="animate-spin" /> : <Send />}
          Enviar
        </Button>
      </div>
    </form>
  )
}
