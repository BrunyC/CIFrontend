import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, FileUp, Link2, LoaderCircle, Plus, TriangleAlert, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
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
import { Checkbox } from '@/components/ui/checkbox'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { formatDocument } from '@/lib/brazil'
import { date } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { useCan } from '@/features/auth/permissions'
import { inventoryKeys } from '@/features/inventory/use-inventory'
import { ProductPicker } from '@/features/orders/product-picker'
import {
  purchaseEntriesApi,
  purchaseKeys,
  type PurchaseCostUpdate,
  type PurchaseEntryPreview,
  type PurchaseEntryView,
} from './purchase-entries-api'
import {
  COST_UPDATE_LABELS,
  COST_UPDATES,
  entryChoiceErrors,
  initialEntryChoices,
  MATCH_LABELS,
  newProductLink,
  toEntryInput,
  unitCostPreview,
  type EntryChoice,
} from './purchase-entry'

const MAX_FILE_BYTES = 1_500_000

const quantityText = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 4 })

/** Compras: entrada de mercadoria pelo XML da nota do fornecedor. */
export function PurchasesPage() {
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const list = useQuery({
    queryKey: purchaseKeys.list(page),
    queryFn: ({ signal }) => purchaseEntriesApi.list(page, signal),
  })
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Compras"
        description="Entrada de mercadoria pela nota do fornecedor: envie o XML, confira os produtos e a plataforma soma o estoque, atualiza o custo e lança as parcelas em contas a pagar."
      />
      <Card>
        <CardHeader>
          <CardTitle>Entradas de mercadoria</CardTitle>
          <CardDescription>
            Os itens são reconhecidos pelo código de barras, pelo SKU ou pela ligação feita numa
            compra anterior do mesmo fornecedor.
          </CardDescription>
          <CardAction>
            <Button onClick={() => setCreating(true)}>
              <Plus />
              Nova entrada
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-4">
          {list.isPending ? (
            <Skeleton className="h-24 w-full" />
          ) : list.isError ? (
            <p className="text-sm text-destructive">
              {list.error instanceof ApiError
                ? list.error.message
                : 'Não foi possível carregar as compras.'}
            </p>
          ) : list.data.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma entrada de mercadoria ainda.</p>
          ) : (
            <ul className="divide-y">
              {list.data.items.map((entry) => (
                <EntryRow key={entry.id} entry={entry} />
              ))}
            </ul>
          )}
          {pages > 1 && (
            <div className="flex items-center justify-end gap-2 text-sm">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Anterior
              </Button>
              <span className="text-muted-foreground">
                Página {page} de {pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
              >
                Próxima
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      {creating && <NewEntryDialog onClose={() => setCreating(false)} />}
    </div>
  )
}

function EntryRow({ entry }: { entry: PurchaseEntryView }) {
  const units = entry.lines.reduce((sum, l) => sum + l.quantity, 0)
  return (
    <li className="space-y-1 py-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">{entry.supplier.legalName}</span>
        <span>{formatMoney(entry.total)}</span>
      </div>
      <p className="text-muted-foreground">
        NF-e nº {entry.number}, série {entry.series}, de {date.format(new Date(entry.issuedAt))} ·
        entrada em {date.format(new Date(entry.createdAt))} · {entry.lines.length}{' '}
        {entry.lines.length === 1 ? 'produto' : 'produtos'}, {units}{' '}
        {units === 1 ? 'unidade' : 'unidades'}
        {entry.payables > 0 &&
          ` · ${entry.payables} ${entry.payables === 1 ? 'conta a pagar' : 'contas a pagar'}`}
      </p>
    </li>
  )
}

function NewEntryDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const canFinance = useCan('finance.view')
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)
  const [xml, setXml] = useState<string | null>(null)
  const [preview, setPreview] = useState<PurchaseEntryPreview | null>(null)
  const [choices, setChoices] = useState<EntryChoice[]>([])
  const [costUpdate, setCostUpdate] = useState<PurchaseCostUpdate>('average')
  const [createPayables, setCreatePayables] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onFile(file: File) {
    setError(null)
    if (file.size > MAX_FILE_BYTES) {
      setError('Arquivo grande demais para uma NF-e.')
      return
    }
    setReading(true)
    try {
      const text = await file.text()
      const result = await purchaseEntriesApi.preview(text)
      setXml(text)
      setPreview(result)
      setChoices(initialEntryChoices(result.items))
      setCostUpdate(result.defaults.costUpdate)
      setCreatePayables(canFinance && result.defaults.createPayables)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível ler o arquivo.')
    } finally {
      setReading(false)
    }
  }

  function update(position: number, change: Partial<EntryChoice>) {
    setChoices((list) => list.map((c) => (c.position === position ? { ...c, ...change } : c)))
  }

  const errors = entryChoiceErrors(choices)
  const chosen = choices.filter((c) => c.product)
  const blocked = !preview || preview.issues.length > 0 || !!preview.existing
  const canSend = !blocked && chosen.length > 0 && errors.size === 0 && !sending

  async function submit() {
    if (!xml || !canSend) return
    setSending(true)
    setError(null)
    try {
      await purchaseEntriesApi.confirm(xml, toEntryInput(choices, costUpdate, createPayables))
      toast.success('Entrada registrada. O estoque e o custo são atualizados em instantes.')
      void queryClient.invalidateQueries({ queryKey: purchaseKeys.all })
      void queryClient.invalidateQueries({ queryKey: inventoryKeys.all })
      onClose()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível dar entrada na nota.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !sending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Nova entrada de mercadoria</DialogTitle>
          <DialogDescription>
            Envie o XML autorizado da nota que o fornecedor emitiu para a sua empresa.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <label
              htmlFor={inputId}
              className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed p-4 text-sm hover:bg-muted/50"
            >
              {reading ? (
                <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
              ) : (
                <FileUp className="size-5 text-muted-foreground" />
              )}
              <span>
                {reading
                  ? 'Lendo a nota...'
                  : preview
                    ? 'Escolher outro XML'
                    : 'Escolher o XML da nota do fornecedor (.xml)'}
              </span>
            </label>
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              accept=".xml,application/xml,text/xml"
              className="sr-only"
              disabled={reading || sending}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (inputRef.current) inputRef.current.value = ''
                if (file) void onFile(file)
              }}
            />
          </div>

          {preview && (
            <>
              <div className="space-y-1 rounded-md border p-3 text-sm">
                <p className="font-medium">
                  {preview.source.supplier.legalName} ·{' '}
                  {formatDocument(preview.source.supplier.document)}
                </p>
                <p>
                  NF-e nº {preview.source.number}, série {preview.source.series}, de{' '}
                  {date.format(new Date(preview.source.issuedAt))} ·{' '}
                  {formatMoney(preview.source.total)}
                  {preview.source.homologation && ' · homologação (sem valor fiscal)'}
                </p>
              </div>

              {preview.existing && (
                <Alert>
                  <TriangleAlert />
                  <AlertDescription>
                    Esta nota já deu entrada em {date.format(new Date(preview.existing.createdAt))}.
                  </AlertDescription>
                </Alert>
              )}

              {preview.issues.length > 0 && (
                <Alert variant="destructive">
                  <TriangleAlert />
                  <AlertDescription>
                    <ul className="list-disc pl-4">
                      {preview.issues.map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              <ul className="divide-y rounded-md border">
                {preview.items.map((item) => {
                  const choice = choices.find((c) => c.position === item.position)
                  if (!choice) return null
                  const fieldId = `entry-item-${item.position}`
                  const unitCost = choice.product
                    ? unitCostPreview(item.itemCost, choice.quantity)
                    : null
                  const match = item.match
                  return (
                    <li key={item.position} className="space-y-2 p-3 text-sm">
                      <div>
                        <span className="font-medium">
                          {item.position}. {item.description}
                        </span>
                        <span className="block text-muted-foreground">
                          Código {item.code}
                          {item.gtin && ` · EAN ${item.gtin}`} · {quantityText(item.noteQuantity)}{' '}
                          {item.unit} na nota · custo {formatMoney(item.itemCost)} (com frete, IPI e
                          ST)
                        </span>
                      </div>
                      {match && (match.kind === 'kit' || !match.active) && (
                        <p className="text-destructive">
                          {match.kind === 'kit'
                            ? `O SKU ${match.sku} é um kit: escolha o produto que compõe o kit.`
                            : `O produto ${match.sku} está arquivado: desarquive ou escolha outro.`}
                        </p>
                      )}
                      <div className="flex flex-wrap items-start gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <span className="text-sm font-medium">Produto no estoque</span>
                          <div className="flex flex-wrap items-center gap-2">
                            {choice.product ? (
                              <>
                                <Badge variant="secondary">
                                  {choice.product.sku} · {choice.product.name}
                                </Badge>
                                {match && match.variantId === choice.product.variantId && (
                                  <span className="text-muted-foreground">
                                    {MATCH_LABELS[match.via]}
                                  </span>
                                )}
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  aria-label="Não dar entrada neste item"
                                  disabled={blocked}
                                  onClick={() => update(item.position, { product: null })}
                                >
                                  <X />
                                </Button>
                              </>
                            ) : (
                              <span className="text-muted-foreground">
                                Sem produto: não entra no estoque.
                              </span>
                            )}
                            <ProductPicker
                              size="sm"
                              disabled={blocked}
                              onSelect={(v) =>
                                update(item.position, {
                                  product: {
                                    variantId: v.variantId,
                                    sku: v.sku,
                                    name: v.productName,
                                  },
                                })
                              }
                            >
                              <Link2 />
                              {choice.product ? 'Trocar' : 'Escolher produto'}
                            </ProductPicker>
                            {!choice.product && !blocked && (
                              <Button size="sm" variant="ghost" asChild>
                                <a href={newProductLink(item)} target="_blank" rel="noreferrer">
                                  <ExternalLink />
                                  Cadastrar produto
                                </a>
                              </Button>
                            )}
                          </div>
                        </div>
                        {choice.product && (
                          <Field className="w-36">
                            <FieldLabel htmlFor={`${fieldId}-qty`}>Unidades no estoque</FieldLabel>
                            <Input
                              id={`${fieldId}-qty`}
                              inputMode="numeric"
                              value={choice.quantity}
                              disabled={blocked}
                              aria-invalid={errors.has(item.position)}
                              onChange={(e) => update(item.position, { quantity: e.target.value })}
                            />
                            {unitCost !== null && (
                              <FieldDescription>{formatMoney(unitCost)} cada</FieldDescription>
                            )}
                          </Field>
                        )}
                      </div>
                      {errors.has(item.position) && (
                        <p className="text-destructive">{errors.get(item.position)}</p>
                      )}
                    </li>
                  )
                })}
              </ul>

              <p className="text-sm text-muted-foreground">
                Produto novo? Cadastre na outra aba (os dados da nota já vêm preenchidos) e depois
                use "Escolher produto" aqui.
              </p>

              <Field>
                <FieldLabel htmlFor="entry-cost">Custo dos produtos</FieldLabel>
                <Select
                  value={costUpdate}
                  disabled={blocked}
                  onValueChange={(v) => setCostUpdate(v as PurchaseCostUpdate)}
                >
                  <SelectTrigger id="entry-cost" className="w-full min-w-0 sm:w-96">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COST_UPDATES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {COST_UPDATE_LABELS[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>O padrão fica em Configurações &gt; Automações.</FieldDescription>
              </Field>

              {canFinance && preview.payables.length > 0 && (
                <div className="space-y-2 rounded-md border p-3 text-sm">
                  <label className="flex items-center gap-2 font-medium">
                    <Checkbox
                      checked={createPayables}
                      disabled={blocked}
                      onCheckedChange={(v) => setCreatePayables(v === true)}
                    />
                    Lançar em contas a pagar
                  </label>
                  <ul className="pl-6 text-muted-foreground">
                    {preview.payables.map((p) => (
                      <li key={p.label}>
                        Parcela {p.label}: {formatMoney(p.amount)}, vence em{' '}
                        {date.format(new Date(`${p.dueDate}T12:00:00`))}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={sending} onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!canSend} onClick={() => void submit()}>
            {sending && <LoaderCircle className="animate-spin" />}
            Dar entrada
            {chosen.length > 0 && ` (${chosen.length} ${chosen.length === 1 ? 'item' : 'itens'})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
