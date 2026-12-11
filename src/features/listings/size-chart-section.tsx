import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert, LoaderCircle, Pencil, Plus, Ruler, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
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
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  listingKeys,
  listingsApi,
  type CreateSizeChartInput,
  type ListingView,
  type MeasureType,
  type SizeChartsOverview,
  type SizeChartView,
} from './listings-api'
import { listingSizes, sizesOutside } from './size-chart'
import { SizeChartForm } from './size-chart-form'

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
            <Button type="button" variant="ghost" asChild>
              <Link to="/anuncios/tabelas-de-medidas">
                <Pencil />
                Editar medidas
              </Link>
            </Button>
          )}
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
  const mainAttributeId = spec.mainCandidates[0]

  const create = useMutation({
    mutationFn: (input: CreateSizeChartInput) => listingsApi.createSizeChart(listing.id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(listingKeys.detail(listing.id), updated)
      void queryClient.invalidateQueries({ queryKey: listingKeys.sizeCharts(listing.id) })
      toast.success('Tabela de medidas criada no Mercado Livre e escolhida para o anúncio')
      onDone()
    },
  })

  return (
    <SizeChartForm
      title="Criar tabela de medidas"
      description={`Uma linha por tamanho, com as medidas pedidas pelo Mercado Livre para este tipo de produto (${overview.gender.name}, marca ${overview.brand}).`}
      spec={spec}
      measureTypeNames={overview.measureTypeNames}
      defaultName={`${listing.categoryName ?? 'Tabela'} ${overview.gender.name} ${overview.brand}`}
      sizes={listingSizes(listing, variants, mainAttributeId)}
      submitLabel="Criar e usar no anúncio"
      pending={create.isPending}
      error={create.error}
      onSubmit={(input) => create.mutate(input)}
      onBack={onBack}
      backLabel="Voltar às tabelas"
    />
  )
}
