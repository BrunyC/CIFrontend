import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { inventoryApi, type MovementType, type StockRow } from './inventory-api'
import {
  formatDelta,
  formatQuantity,
  MOVEMENT_LABELS,
  parseQuantity,
  previewMovement,
} from './stock-movement'
import { inventoryKeys } from './use-inventory'

const NOTE_MAX = 500

const HINTS: Record<MovementType, string> = {
  entry: 'Mercadoria que chegou (compra, produção, devolução ao estoque).',
  exit: 'Perda, avaria, brinde ou uso interno. O saldo não pode ficar negativo.',
  count: 'Informe quantas unidades você contou: o saldo passa a ser esse número.',
}

const QUANTITY_LABELS: Record<MovementType, string> = {
  entry: 'Quantidade que entrou',
  exit: 'Quantidade que saiu',
  count: 'Quantidade contada',
}

interface StockMovementDialogProps {
  /** SKU a movimentar; null fecha o diálogo. */
  row: StockRow | null
  initialType?: MovementType
  onClose: () => void
}

export function StockMovementDialog({ row, initialType, onClose }: StockMovementDialogProps) {
  return (
    <Dialog open={!!row} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        {row && (
          <MovementForm
            key={row.variantId}
            row={row}
            initialType={initialType ?? 'entry'}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function MovementForm({
  row,
  initialType,
  onClose,
}: {
  row: StockRow
  initialType: MovementType
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [type, setType] = useState<MovementType>(initialType)
  const [quantityText, setQuantityText] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const onHand = row.onHand ?? 0
  const quantity = parseQuantity(quantityText)
  const preview = previewMovement(type, onHand, quantity)
  const error = serverError ?? (preview.ok ? null : preview.error)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!preview.ok || quantity === null) return
    setSaving(true)
    setServerError(null)
    try {
      const result = await inventoryApi.move({
        type,
        note: note.trim() || undefined,
        items: [{ variantId: row.variantId, quantity }],
      })
      await queryClient.invalidateQueries({ queryKey: inventoryKeys.all })
      const after = result.updated[0]?.onHand ?? preview.onHand
      toast.success(`${MOVEMENT_LABELS[type]} registrada`, {
        description: `${row.sku}: ${formatQuantity(after)} em estoque`,
      })
      onClose()
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : 'Não foi possível registrar a movimentação.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Movimentar estoque</DialogTitle>
        <DialogDescription className="sr-only">
          Registre uma entrada, saída ou contagem para o SKU {row.sku}.
        </DialogDescription>
      </DialogHeader>

      <div className="flex items-center gap-3 rounded-lg border p-3">
        <ProductThumbnail url={row.imageUrl} alt={row.productName} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{row.productName}</p>
          <p className="truncate text-xs text-muted-foreground">
            <span className="font-mono">{row.sku}</span>
            {row.label && ` · ${row.label}`}
          </p>
        </div>
        <div className="text-right">
          <p className="text-lg font-semibold tabular-nums">{formatQuantity(onHand)}</p>
          <p className="text-xs text-muted-foreground">em estoque</p>
        </div>
      </div>

      <Tabs
        value={type}
        onValueChange={(v) => {
          setType(v as MovementType)
          setServerError(null)
        }}
      >
        <TabsList className="w-full">
          {(['entry', 'exit', 'count'] as const).map((t) => (
            <TabsTrigger key={t} value={t} className="flex-1">
              {MOVEMENT_LABELS[t]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <FieldGroup className="gap-4">
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="movement-quantity">{QUANTITY_LABELS[type]}</FieldLabel>
          <Input
            id="movement-quantity"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            placeholder="0"
            value={quantityText}
            aria-invalid={!!error}
            onChange={(e) => {
              setQuantityText(e.target.value)
              setServerError(null)
            }}
          />
          {error ? (
            <FieldError>{error}</FieldError>
          ) : (
            <FieldDescription>{HINTS[type]}</FieldDescription>
          )}
        </Field>

        <Field>
          <FieldLabel htmlFor="movement-note">Observação (opcional)</FieldLabel>
          <Textarea
            id="movement-note"
            rows={2}
            maxLength={NOTE_MAX}
            placeholder={
              type === 'entry' ? 'Ex.: NF 1234 do fornecedor' : 'Ex.: avaria no transporte'
            }
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      </FieldGroup>

      <div
        className="flex items-center justify-center gap-3 rounded-lg bg-muted px-4 py-3 text-sm"
        aria-live="polite"
      >
        <span className="text-muted-foreground">Saldo</span>
        <span className="font-medium tabular-nums">{formatQuantity(onHand)}</span>
        <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
        <span className="font-semibold tabular-nums">
          {preview.ok ? formatQuantity(preview.onHand) : '—'}
        </span>
        {preview.ok && preview.delta !== 0 && (
          <span
            className={cn('tabular-nums', preview.delta > 0 ? 'text-success' : 'text-destructive')}
          >
            ({formatDelta(preview.delta)})
          </span>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!preview.ok || saving}>
          {saving && <LoaderCircle className="animate-spin" />}
          Registrar {MOVEMENT_LABELS[type].toLowerCase()}
        </Button>
      </DialogFooter>
    </form>
  )
}
