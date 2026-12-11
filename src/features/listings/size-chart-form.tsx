import { CircleAlert, LoaderCircle, Plus, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ApiError } from '@/lib/api'
import type { CreateSizeChartInput, MeasureType, SizeGridField, SizeGridSpec } from './listings-api'
import {
  cleanRow,
  fieldLabel,
  fillListMatches,
  initialRows,
  measureUnits,
  rowFieldsFor,
  type ChartRowDraft,
} from './size-chart'

interface SizeChartFormProps {
  title: string
  description: ReactNode
  spec: SizeGridSpec
  measureTypeNames: Record<MeasureType, string>
  defaultName: string
  /** Tamanhos que já entram como linhas (ex.: os do anúncio). */
  sizes: string[]
  /** Campos a mais no topo (ex.: marca da tabela). */
  extraFields?: ReactNode
  submitLabel: string
  pending: boolean
  error: unknown
  onSubmit: (input: CreateSizeChartInput) => void
  /** Volta para a tela anterior (ausente = sem botão). */
  onBack?: () => void
  backLabel?: string
}

/**
 * Formulário de criação de tabela de medidas, com as colunas que o ML pede
 * para o tipo de produto. Usado dentro de um Dialog.
 */
export function SizeChartForm({
  title,
  description,
  spec,
  measureTypeNames,
  defaultName,
  sizes,
  extraFields,
  submitLabel,
  pending,
  error,
  onSubmit,
  onBack,
  backLabel = 'Voltar',
}: SizeChartFormProps) {
  const [name, setName] = useState(defaultName.slice(0, 60))
  const [measureType, setMeasureType] = useState<MeasureType | null>(spec.measureTypes[0] ?? null)
  const [mainAttributeId, setMainAttributeId] = useState(spec.mainCandidates[0])
  const [chartAttributes, setChartAttributes] = useState<Record<string, string>>({})
  const fields = rowFieldsFor(spec, measureType)
  const [rows, setRows] = useState<ChartRowDraft[]>(() =>
    initialRows(sizes, fields, mainAttributeId),
  )

  // Ao digitar o tamanho, listas vazias de mesmo nome (Equivalências) são preenchidas.
  const setCell = (index: number, id: string, value: string) =>
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row
        const next = { ...row, [id]: value }
        return id === mainAttributeId ? fillListMatches(next, fields, mainAttributeId) : next
      }),
    )

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          {description} Os campos com * são obrigatórios; medidas em {measureUnits(fields)}.
        </DialogDescription>
      </DialogHeader>
      <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-1">
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="chart-name">Nome da tabela</FieldLabel>
            <Input
              id="chart-name"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
            />
            <FieldDescription>Só você vê: serve para achar a tabela depois.</FieldDescription>
          </Field>
          {extraFields}
          {spec.mainCandidates.length > 1 && (
            <Field>
              <FieldLabel htmlFor="chart-main">Coluna do tamanho</FieldLabel>
              <Select value={mainAttributeId} onValueChange={setMainAttributeId}>
                <SelectTrigger id="chart-main" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {spec.mainCandidates.map((id) => (
                    <SelectItem key={id} value={id}>
                      {fieldLabel(spec.rowFields.find((f) => f.id === id) as SizeGridField)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>Deve ser igual ao tamanho das variações.</FieldDescription>
            </Field>
          )}
          {spec.chartFields.map((field) => (
            <Field key={field.id}>
              <FieldLabel htmlFor={`chart-attr-${field.id}`}>
                {fieldLabel(field)}
                {field.required && ' *'}
              </FieldLabel>
              <CellInput
                id={`chart-attr-${field.id}`}
                field={field}
                value={chartAttributes[field.id] ?? ''}
                onChange={(value) => setChartAttributes((prev) => ({ ...prev, [field.id]: value }))}
              />
            </Field>
          ))}
        </FieldGroup>
        {spec.measureTypes.length > 1 && (
          <Field>
            <FieldLabel>Tipo de medida</FieldLabel>
            <RadioGroup
              value={measureType ?? ''}
              onValueChange={(v) => setMeasureType(v as MeasureType)}
              className="grid gap-3 sm:grid-cols-2"
            >
              {spec.measureTypes.map((type) => (
                <Label
                  key={type}
                  htmlFor={`measure-${type}`}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-data-[state=checked]:border-primary"
                >
                  <RadioGroupItem value={type} id={`measure-${type}`} className="mt-0.5" />
                  <span className="space-y-1 font-normal">
                    <span className="block font-medium">{measureTypeNames[type]}</span>
                    <span className="block text-sm text-muted-foreground">
                      {type === 'BODY_MEASURE'
                        ? 'Medidas de quem vai vestir (peito, cintura, altura).'
                        : 'Medidas da peça estendida (largura, comprimento).'}
                    </span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </Field>
        )}
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                {fields.map((field) => (
                  <ColumnHead
                    key={field.id}
                    field={field}
                    spec={spec}
                    mainAttributeId={mainAttributeId}
                  />
                ))}
                <TableHead className="w-10">
                  <span className="sr-only">Remover</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={index}>
                  {fields.map((field) => (
                    <TableCell key={field.id} className="p-1.5">
                      <CellInput
                        field={field}
                        value={row[field.id] ?? ''}
                        onChange={(value) => setCell(index, field.id, value)}
                        label={`${fieldLabel(field)}, linha ${index + 1}`}
                      />
                    </TableCell>
                  ))}
                  <TableCell className="p-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remover linha ${index + 1}`}
                      onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
                      disabled={rows.length === 1}
                    >
                      <X />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRows((prev) => [...prev, {}])}
          disabled={rows.length >= spec.maxRows}
        >
          <Plus />
          Adicionar tamanho
        </Button>
      </div>
      <ErrorAlert error={error} fallback="Não foi possível criar a tabela." />
      <DialogFooter className={onBack ? 'sm:justify-between' : undefined}>
        {onBack && (
          <Button type="button" variant="outline" onClick={onBack}>
            {backLabel}
          </Button>
        )}
        <Button
          type="button"
          onClick={() =>
            onSubmit({
              name,
              measureType,
              mainAttributeId,
              attributes: cleanRow(chartAttributes),
              rows: rows.map(cleanRow),
            })
          }
          disabled={pending}
        >
          {pending && <LoaderCircle className="animate-spin" />}
          {submitLabel}
        </Button>
      </DialogFooter>
    </>
  )
}

/** Cabeçalho da coluna: nome, * se obrigatória e a unidade. */
export function ColumnHead({
  field,
  spec,
  mainAttributeId,
}: {
  field: SizeGridField
  spec: SizeGridSpec
  mainAttributeId: string
}) {
  return (
    <TableHead className="min-w-32 whitespace-normal align-bottom">
      {fieldLabel(field)}
      {field.required && !otherMain(spec, mainAttributeId, field) && ' *'}
      {field.kind === 'measure' && field.defaultUnit && (
        <span className="block text-xs font-normal text-muted-foreground">{field.defaultUnit}</span>
      )}
    </TableHead>
  )
}

export function ErrorAlert({ error, fallback }: { error: unknown; fallback: string }) {
  if (!error) return null
  return (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertDescription>{error instanceof ApiError ? error.message : fallback}</AlertDescription>
    </Alert>
  )
}

/** Outras colunas de tamanho (ex.: US quando a principal é BR) não são obrigatórias. */
function otherMain(spec: SizeGridSpec, mainAttributeId: string, field: SizeGridField): boolean {
  return spec.mainCandidates.includes(field.id) && field.id !== mainAttributeId
}

export function CellInput({
  id,
  field,
  value,
  onChange,
  label,
  disabled,
}: {
  id?: string
  field: SizeGridField
  value: string
  onChange: (value: string) => void
  label?: string
  disabled?: boolean
}) {
  if (field.kind === 'list' && field.values.length > 0) {
    return (
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger id={id} className="w-full" aria-label={label}>
          <SelectValue placeholder="Selecione" />
        </SelectTrigger>
        <SelectContent>
          {field.values.map((v) => (
            <SelectItem key={v.id} value={v.id}>
              {v.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }
  return (
    <Input
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      inputMode={field.kind === 'measure' ? 'decimal' : undefined}
      placeholder={field.kind === 'measure' ? (field.defaultUnit ?? '') : undefined}
      aria-label={label}
      disabled={disabled}
    />
  )
}
