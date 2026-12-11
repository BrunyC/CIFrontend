import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert, LoaderCircle, Plus, Ruler, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  listingKeys,
  listingsApi,
  type ListingView,
  type MeasureType,
  type SizeChartsOverview,
  type SizeChartView,
  type SizeGridField,
} from './listings-api'
import {
  cleanRow,
  fieldLabel,
  initialRows,
  listingSizes,
  rowFieldsFor,
  sizesOutside,
  type ChartRowDraft,
} from './size-chart'

interface VariantLike {
  status?: string
  attributes: Array<{ name: string; value: string }>
}

interface SizeChartSectionProps {
  listing: ListingView
  variants: VariantLike[]
  /** Há alterações não salvas: a tabela usa o gênero e a marca salvos. */
  dirty: boolean
  /** Pendência da tabela no checklist salvo. */
  pending: boolean
}

/**
 * Tabela de medidas (moda): o ML exige uma tabela com as medidas de cada
 * tamanho. Ela fica na conta do ML e pode ser reaproveitada em outros anúncios.
 */
export function SizeChartSection({ listing, variants, dirty, pending }: SizeChartSectionProps) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const chart = listing.sizeChart
  const sizes = chart ? listingSizes(listing, variants, chart.mainAttributeId) : []
  const outside = chart ? sizesOutside(chart, sizes) : []

  const remove = useMutation({
    mutationFn: () => listingsApi.selectSizeChart(listing.id, null),
    onSuccess: (updated) => {
      queryClient.setQueryData(listingKeys.detail(listing.id), updated)
      toast.success('Tabela de medidas removida do anúncio')
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível remover a tabela.'),
  })

  const blockedReason = dirty
    ? 'Salve as alterações antes de mexer na tabela de medidas'
    : undefined

  return (
    <Card id="secao-tabela" className="scroll-mt-24">
      <CardHeader>
        <CardTitle>Tabela de medidas</CardTitle>
        <CardDescription>
          Obrigatória nesta categoria de moda: o comprador vê as medidas de cada tamanho antes de
          comprar. A tabela fica na sua conta do Mercado Livre e pode ser usada em outros anúncios.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {chart ? (
          <div
            className={cn(
              'space-y-3 rounded-lg border p-4',
              outside.length > 0 && 'border-destructive',
            )}
          >
            <div className="flex items-center gap-2 font-medium">
              <Ruler className="size-4 text-muted-foreground" />
              {chart.name}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {chart.rows.map((row) => (
                <Badge key={row.id} variant="secondary">
                  {row.size}
                </Badge>
              ))}
            </div>
            {outside.length > 0 && (
              <p className="text-sm text-destructive">
                {outside.length === 1 ? 'O tamanho' : 'Os tamanhos'} {outside.join(', ')}{' '}
                {outside.length === 1 ? 'não está' : 'não estão'} na tabela: escolha outra ou crie
                uma nova com todos os tamanhos.
              </p>
            )}
          </div>
        ) : (
          <p className={cn('text-sm', pending ? 'text-destructive' : 'text-muted-foreground')}>
            Nenhuma tabela escolhida. Escolha uma tabela da sua conta ou crie uma com os tamanhos
            deste anúncio.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={chart ? 'outline' : 'default'}
            onClick={() => setOpen(true)}
            disabled={dirty}
            title={blockedReason}
          >
            <Ruler />
            {chart ? 'Trocar tabela' : 'Escolher ou criar tabela'}
          </Button>
          {chart && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => remove.mutate()}
              disabled={dirty || remove.isPending}
              title={blockedReason}
            >
              {remove.isPending ? <LoaderCircle className="animate-spin" /> : <X />}
              Remover
            </Button>
          )}
        </div>
      </CardContent>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-5xl">
          {open && (
            <SizeChartPicker listing={listing} variants={variants} onDone={() => setOpen(false)} />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  )
}

function SizeChartPicker({
  listing,
  variants,
  onDone,
}: {
  listing: ListingView
  variants: VariantLike[]
  onDone: () => void
}) {
  const [creating, setCreating] = useState(false)
  const overview = useQuery({
    queryKey: listingKeys.sizeCharts(listing.id),
    queryFn: ({ signal }) => listingsApi.sizeCharts(listing.id, signal),
    staleTime: 60_000,
    retry: false,
  })

  if (overview.isPending) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Tabela de medidas</DialogTitle>
          <DialogDescription>Consultando o Mercado Livre...</DialogDescription>
        </DialogHeader>
        <Skeleton className="h-40 w-full" />
      </>
    )
  }
  if (overview.isError) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Tabela de medidas</DialogTitle>
        </DialogHeader>
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>
            {overview.error instanceof ApiError
              ? overview.error.message
              : 'Não foi possível consultar as tabelas de medidas.'}
          </AlertDescription>
        </Alert>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            Fechar
          </Button>
        </DialogFooter>
      </>
    )
  }
  if (creating || overview.data.charts.length === 0) {
    return (
      <ChartEditor
        listing={listing}
        variants={variants}
        overview={overview.data}
        onBack={overview.data.charts.length > 0 ? () => setCreating(false) : undefined}
        onDone={onDone}
      />
    )
  }
  return (
    <ChartList
      listing={listing}
      variants={variants}
      overview={overview.data}
      onCreate={() => setCreating(true)}
      onDone={onDone}
    />
  )
}

function ChartList({
  listing,
  variants,
  overview,
  onCreate,
  onDone,
}: {
  listing: ListingView
  variants: VariantLike[]
  overview: SizeChartsOverview
  onCreate: () => void
  onDone: () => void
}) {
  const queryClient = useQueryClient()
  const [chosen, setChosen] = useState(listing.sizeChart?.chartId ?? '')
  const select = useMutation({
    mutationFn: (chartId: string) => listingsApi.selectSizeChart(listing.id, chartId),
    onSuccess: (updated) => {
      queryClient.setQueryData(listingKeys.detail(listing.id), updated)
      toast.success('Tabela de medidas escolhida')
      onDone()
    },
  })

  return (
    <>
      <DialogHeader>
        <DialogTitle>Escolher tabela de medidas</DialogTitle>
        <DialogDescription>
          Tabelas da sua conta do Mercado Livre para este tipo de produto ({overview.gender.name}).
          A tabela precisa ter todos os tamanhos do anúncio.
        </DialogDescription>
      </DialogHeader>
      <RadioGroup
        value={chosen}
        onValueChange={setChosen}
        className="max-h-[50vh] gap-2 overflow-y-auto"
      >
        {overview.charts.map((chart) => (
          <ChartOption
            key={chart.id}
            chart={chart}
            overview={overview}
            missing={sizesOutside(
              {
                rows: chart.rows.map((r) => ({
                  id: r.id,
                  size: r.values[chart.mainAttributeId] ?? '',
                })),
              },
              listingSizes(listing, variants, chart.mainAttributeId),
            )}
          />
        ))}
      </RadioGroup>
      {select.isError && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>
            {select.error instanceof ApiError
              ? select.error.message
              : 'Não foi possível escolher a tabela.'}
          </AlertDescription>
        </Alert>
      )}
      <DialogFooter className="sm:justify-between">
        <Button type="button" variant="outline" onClick={onCreate}>
          <Plus />
          Criar nova tabela
        </Button>
        <Button
          type="button"
          onClick={() => select.mutate(chosen)}
          disabled={!chosen || select.isPending}
        >
          {select.isPending && <LoaderCircle className="animate-spin" />}
          Usar esta tabela
        </Button>
      </DialogFooter>
    </>
  )
}

function ChartOption({
  chart,
  overview,
  missing,
}: {
  chart: SizeChartView
  overview: SizeChartsOverview
  missing: string[]
}) {
  const sizes = chart.rows.map((r) => r.values[chart.mainAttributeId]).filter(Boolean)
  const measure = overview.measureTypeNames[chart.measureType as MeasureType]
  return (
    <Label
      htmlFor={`chart-${chart.id}`}
      className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-data-[state=checked]:border-primary has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-primary"
    >
      <RadioGroupItem value={chart.id} id={`chart-${chart.id}`} className="mt-0.5" />
      <span className="min-w-0 flex-1 space-y-1 font-normal">
        <span className="block font-medium">{chart.name}</span>
        <span className="block text-sm text-muted-foreground">
          {[measure, chart.type === 'SPECIFIC' ? null : 'tabela do Mercado Livre']
            .filter(Boolean)
            .join(' · ')}
          {measure || chart.type !== 'SPECIFIC' ? ' · ' : ''}
          Tamanhos: {sizes.join(', ') || '—'}
        </span>
        {missing.length > 0 && (
          <span className="block text-sm text-destructive">
            Falta {missing.length === 1 ? 'o tamanho' : 'os tamanhos'} {missing.join(', ')}
          </span>
        )}
      </span>
    </Label>
  )
}

function ChartEditor({
  listing,
  variants,
  overview,
  onBack,
  onDone,
}: {
  listing: ListingView
  variants: VariantLike[]
  overview: SizeChartsOverview
  /** Volta para a lista (ausente quando a conta ainda não tem tabelas). */
  onBack?: () => void
  onDone: () => void
}) {
  const queryClient = useQueryClient()
  const { spec } = overview
  const [name, setName] = useState(() =>
    `${listing.categoryName ?? 'Tabela'} ${overview.gender.name} ${overview.brand}`.slice(0, 60),
  )
  const [measureType, setMeasureType] = useState<MeasureType | null>(spec.measureTypes[0] ?? null)
  const [mainAttributeId, setMainAttributeId] = useState(spec.mainCandidates[0])
  const [chartAttributes, setChartAttributes] = useState<Record<string, string>>({})
  const fields = rowFieldsFor(spec, measureType)
  const [rows, setRows] = useState<ChartRowDraft[]>(() =>
    initialRows(listingSizes(listing, variants, mainAttributeId), fields, mainAttributeId),
  )

  const create = useMutation({
    mutationFn: () =>
      listingsApi.createSizeChart(listing.id, {
        name,
        measureType,
        mainAttributeId,
        attributes: cleanRow(chartAttributes),
        rows: rows.map(cleanRow),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(listingKeys.detail(listing.id), updated)
      void queryClient.invalidateQueries({ queryKey: listingKeys.sizeCharts(listing.id) })
      toast.success('Tabela de medidas criada no Mercado Livre e escolhida para o anúncio')
      onDone()
    },
  })

  const setCell = (index: number, id: string, value: string) =>
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, [id]: value } : row)))

  return (
    <>
      <DialogHeader>
        <DialogTitle>Criar tabela de medidas</DialogTitle>
        <DialogDescription>
          Uma linha por tamanho, com as medidas pedidas pelo Mercado Livre para este tipo de produto
          ({overview.gender.name}, marca {overview.brand}). Os campos com * são obrigatórios;
          medidas em {measureUnits(fields)}.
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
                    <span className="block font-medium">{overview.measureTypeNames[type]}</span>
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
                  <TableHead key={field.id} className="min-w-32 whitespace-normal align-bottom">
                    {fieldLabel(field)}
                    {field.required && !otherMain(spec, mainAttributeId, field) && ' *'}
                    {field.kind === 'measure' && field.defaultUnit && (
                      <span className="block text-xs font-normal text-muted-foreground">
                        {field.defaultUnit}
                      </span>
                    )}
                  </TableHead>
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
      {create.isError && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>
            {create.error instanceof ApiError
              ? create.error.message
              : 'Não foi possível criar a tabela.'}
          </AlertDescription>
        </Alert>
      )}
      <DialogFooter className={onBack ? 'sm:justify-between' : undefined}>
        {onBack && (
          <Button type="button" variant="outline" onClick={onBack}>
            Voltar às tabelas
          </Button>
        )}
        <Button type="button" onClick={() => create.mutate()} disabled={create.isPending}>
          {create.isPending && <LoaderCircle className="animate-spin" />}
          Criar e usar no anúncio
        </Button>
      </DialogFooter>
    </>
  )
}

/** Outras colunas de tamanho (ex.: US quando a principal é BR) não são obrigatórias. */
function otherMain(
  spec: SizeChartsOverview['spec'],
  mainAttributeId: string,
  field: SizeGridField,
): boolean {
  return spec.mainCandidates.includes(field.id) && field.id !== mainAttributeId
}

function measureUnits(fields: SizeGridField[]): string {
  const units = [...new Set(fields.filter((f) => f.kind === 'measure').map((f) => f.defaultUnit))]
  return units.filter(Boolean).join(' ou ') || 'cm'
}

function CellInput({
  id,
  field,
  value,
  onChange,
  label,
}: {
  id?: string
  field: SizeGridField
  value: string
  onChange: (value: string) => void
  label?: string
}) {
  if (field.kind === 'list' && field.values.length > 0) {
    return (
      <Select value={value} onValueChange={onChange}>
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
    />
  )
}
