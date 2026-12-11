import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CircleAlert, LoaderCircle, Pencil, Plus, Ruler, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useCan } from '@/features/auth/permissions'
import { useMeliAccounts } from '@/features/integrations/use-integrations'
import { ApiError } from '@/lib/api'
import {
  listingKeys,
  listingsApi,
  type AccountSizeChart,
  type AccountSizeChartDetail,
  type AccountSizeChartGroup,
  type MeasureType,
  type SizeGridSpec,
} from './listings-api'
import {
  changedCells,
  chartSizes,
  cleanRow,
  fieldLabel,
  fillListMatches,
  measureUnits,
  rowDraftFromChart,
  rowFieldsFor,
  type ChartRowDraft,
} from './size-chart'
import { CellInput, ColumnHead, ErrorAlert, SizeChartForm } from './size-chart-form'

/** Quantos anúncios mostrar por tabela antes de resumir. */
const USAGE_PREVIEW = 5

const STATUS_NAMES: Record<string, string> = {
  draft: 'rascunho',
  active: 'ativo',
  paused: 'pausado',
}

/**
 * Tabelas de medidas da conta do Mercado Livre: em quais anúncios cada uma
 * está em uso, incluir tamanhos, corrigir medidas e criar tabelas novas.
 */
export function SizeChartsPage() {
  const accounts = useMeliAccounts()
  const active = accounts.data?.filter((a) => a.status === 'active') ?? []
  const [chosen, setChosen] = useState<string | null>(null)
  const mlUserId = chosen ?? active[0]?.mlUserId ?? null
  const canEdit = useCan('listings.publish')
  const [editing, setEditing] = useState<string | null>(null)
  const [creating, setCreating] = useState<AccountSizeChartGroup | null>(null)

  const query = useQuery({
    queryKey: listingKeys.accountSizeCharts(mlUserId ?? ''),
    queryFn: ({ signal }) => listingsApi.accountSizeCharts(mlUserId as string, signal),
    enabled: !!mlUserId,
    staleTime: 60_000,
    retry: false,
  })

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <Button variant="link" className="h-auto p-0 text-muted-foreground" asChild>
            <Link to="/anuncios">
              <ArrowLeft />
              Anúncios
            </Link>
          </Button>
        }
        title="Tabelas de medidas"
        description="As tabelas da sua conta do Mercado Livre para os tipos de produto dos seus anúncios de moda. Uma alteração vale para todos os anúncios que usam a tabela."
        actions={
          active.length > 1 && mlUserId ? (
            <Select value={mlUserId} onValueChange={setChosen}>
              <SelectTrigger className="w-56" aria-label="Conta do Mercado Livre">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {active.map((a) => (
                  <SelectItem key={a.mlUserId} value={a.mlUserId}>
                    {a.nickname}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : undefined
        }
      />
      {accounts.isPending || (mlUserId && query.isPending) ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : !mlUserId ? (
        <Alert>
          <CircleAlert />
          <AlertDescription>
            <span>
              Conecte uma conta do Mercado Livre em{' '}
              <Link to="/integracoes" className="underline">
                Integrações
              </Link>{' '}
              para ver as tabelas de medidas.
            </span>
          </AlertDescription>
        </Alert>
      ) : query.isError ? (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível consultar as tabelas de medidas.'}
          </AlertDescription>
        </Alert>
      ) : query.data && query.data.groups.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Nenhum anúncio desta conta pede tabela de medidas. Elas aparecem aqui quando houver
            anúncios de moda (com categoria e gênero preenchidos).
          </CardContent>
        </Card>
      ) : (
        query.data?.groups.map((group) => (
          <GroupCard
            key={`${group.domainId}:${group.gender.id}`}
            group={group}
            measureTypeNames={query.data.measureTypeNames}
            canEdit={canEdit}
            onEdit={setEditing}
            onCreate={() => setCreating(group)}
          />
        ))
      )}
      {mlUserId && (
        <>
          <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
            <DialogContent className="sm:max-w-5xl">
              {editing && (
                <EditChart
                  mlUserId={mlUserId}
                  chartId={editing}
                  canEdit={canEdit}
                  onDone={() => setEditing(null)}
                />
              )}
            </DialogContent>
          </Dialog>
          <Dialog open={!!creating} onOpenChange={(open) => !open && setCreating(null)}>
            <DialogContent className="sm:max-w-5xl">
              {creating && (
                <CreateChart
                  mlUserId={mlUserId}
                  group={creating}
                  onDone={() => setCreating(null)}
                />
              )}
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  )
}

function GroupCard({
  group,
  measureTypeNames,
  canEdit,
  onEdit,
  onCreate,
}: {
  group: AccountSizeChartGroup
  measureTypeNames: Record<MeasureType, string>
  canEdit: boolean
  onEdit: (chartId: string) => void
  onCreate: () => void
}) {
  // Grupo sem anúncio (tabela usada por um anúncio de outro tipo): sem criação.
  const canCreate = canEdit && group.fromListings
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>
            {group.label} · {group.gender.name}
          </CardTitle>
          <CardDescription>
            {group.charts.length === 0
              ? 'Nenhuma tabela da conta para este tipo de produto e gênero.'
              : `${group.charts.length} ${group.charts.length === 1 ? 'tabela' : 'tabelas'}`}
          </CardDescription>
        </div>
        {canCreate && (
          <Button type="button" variant="outline" onClick={onCreate}>
            <Plus />
            Nova tabela
          </Button>
        )}
      </CardHeader>
      {group.charts.length > 0 && (
        <CardContent className="space-y-3">
          {group.charts.map((chart) => (
            <ChartRow
              key={chart.id}
              chart={chart}
              measureTypeNames={measureTypeNames}
              onEdit={() => onEdit(chart.id)}
              canEdit={canEdit}
            />
          ))}
        </CardContent>
      )}
    </Card>
  )
}

function ChartRow({
  chart,
  measureTypeNames,
  canEdit,
  onEdit,
}: {
  chart: AccountSizeChart
  measureTypeNames: Record<MeasureType, string>
  canEdit: boolean
  onEdit: () => void
}) {
  const measure = measureTypeNames[chart.measureType as MeasureType]
  const shown = chart.usedBy.slice(0, USAGE_PREVIEW)
  const more = chart.usedBy.length - shown.length
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4">
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2 font-medium">
          <Ruler className="size-4 text-muted-foreground" />
          {chart.name}
          {!chart.editable && <Badge variant="outline">do Mercado Livre</Badge>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          {measure && <span className="mr-1">{measure} ·</span>}
          {chartSizes(chart).map((size) => (
            <Badge key={size} variant="secondary">
              {size}
            </Badge>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {chart.usedBy.length === 0 ? (
            'Nenhum anúncio da plataforma usa esta tabela.'
          ) : (
            <>
              Em uso em:{' '}
              {shown.map((listing, index) => (
                <span key={listing.id}>
                  {index > 0 && ', '}
                  <Link to={`/anuncios/${listing.id}`} className="text-foreground underline">
                    {listing.title}
                  </Link>
                  {STATUS_NAMES[listing.status] && ` (${STATUS_NAMES[listing.status]})`}
                </span>
              ))}
              {more > 0 && ` e mais ${more}`}
            </>
          )}
        </p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onEdit}>
        <Pencil />
        {chart.editable && canEdit ? 'Editar' : 'Ver medidas'}
      </Button>
    </div>
  )
}

function useRefreshCharts(mlUserId: string) {
  const queryClient = useQueryClient()
  return (detail: AccountSizeChartDetail) => {
    queryClient.setQueryData(listingKeys.accountSizeChart(mlUserId, detail.chart.id), detail)
    void queryClient.invalidateQueries({ queryKey: listingKeys.accountSizeCharts(mlUserId) })
    // Anúncios guardam uma cópia da tabela (tamanhos, nome).
    void queryClient.invalidateQueries({ queryKey: ['meli-listing'] })
    void queryClient.invalidateQueries({ queryKey: ['meli-listing-size-charts'] })
  }
}

function CreateChart({
  mlUserId,
  group,
  onDone,
}: {
  mlUserId: string
  group: AccountSizeChartGroup
  onDone: () => void
}) {
  const refresh = useRefreshCharts(mlUserId)
  const [brand, setBrand] = useState(group.brand)
  const specQuery = useQuery({
    queryKey: listingKeys.sizeChartSpec(mlUserId, group.domainId, group.gender.id),
    queryFn: ({ signal }) =>
      listingsApi.sizeChartSpec(mlUserId, group.domainId, group.gender.id, signal),
    staleTime: 10 * 60_000,
    retry: false,
  })
  const create = useMutation({
    mutationFn: (input: Parameters<typeof listingsApi.createSizeChart>[1]) =>
      listingsApi.createAccountSizeChart(mlUserId, {
        ...input,
        domainId: group.domainId,
        genderId: group.gender.id,
        brand,
      }),
    onSuccess: (detail) => {
      refresh(detail)
      toast.success('Tabela de medidas criada no Mercado Livre')
      onDone()
    },
  })

  if (specQuery.isPending || specQuery.isError) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Nova tabela de medidas</DialogTitle>
          <DialogDescription>
            {specQuery.isPending
              ? 'Consultando o Mercado Livre...'
              : `${group.label} · ${group.gender.name}`}
          </DialogDescription>
        </DialogHeader>
        {specQuery.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <ErrorAlert error={specQuery.error} fallback="Não foi possível consultar as medidas." />
        )}
      </>
    )
  }
  return (
    <SizeChartForm
      title="Nova tabela de medidas"
      description={`Uma linha por tamanho, com as medidas pedidas pelo Mercado Livre para ${group.label} (${group.gender.name}).`}
      spec={specQuery.data.spec}
      measureTypeNames={specQuery.data.measureTypeNames}
      defaultName={`${group.label} ${group.gender.name} ${brand}`.trim()}
      sizes={[]}
      extraFields={
        <Field>
          <FieldLabel htmlFor="chart-brand">Marca</FieldLabel>
          <Input
            id="chart-brand"
            value={brand}
            maxLength={100}
            onChange={(e) => setBrand(e.target.value)}
          />
          <FieldDescription>A mesma marca dos anúncios que vão usar a tabela.</FieldDescription>
        </Field>
      }
      submitLabel="Criar tabela"
      pending={create.isPending}
      error={create.error}
      onSubmit={(input) => create.mutate(input)}
    />
  )
}

function EditChart({
  mlUserId,
  chartId,
  canEdit,
  onDone,
}: {
  mlUserId: string
  chartId: string
  canEdit: boolean
  onDone: () => void
}) {
  const detail = useQuery({
    queryKey: listingKeys.accountSizeChart(mlUserId, chartId),
    queryFn: ({ signal }) => listingsApi.accountSizeChart(mlUserId, chartId, signal),
    retry: false,
  })
  if (detail.isPending || detail.isError) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Tabela de medidas</DialogTitle>
          <DialogDescription>
            {detail.isPending
              ? 'Consultando o Mercado Livre...'
              : 'Não foi possível abrir a tabela.'}
          </DialogDescription>
        </DialogHeader>
        {detail.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <ErrorAlert error={detail.error} fallback="Não foi possível consultar a tabela." />
        )}
      </>
    )
  }
  const { chart, spec } = detail.data
  if (!spec) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{chart.name}</DialogTitle>
          <DialogDescription>
            O Mercado Livre não informou as colunas deste tipo de produto.
          </DialogDescription>
        </DialogHeader>
      </>
    )
  }
  return (
    <ChartEditForm
      key={chart.id}
      mlUserId={mlUserId}
      detail={detail.data}
      spec={spec}
      readOnly={!canEdit || !chart.editable}
      onDone={onDone}
    />
  )
}

function ChartEditForm({
  mlUserId,
  detail,
  spec,
  readOnly,
  onDone,
}: {
  mlUserId: string
  detail: AccountSizeChartDetail
  spec: SizeGridSpec
  readOnly: boolean
  onDone: () => void
}) {
  const refresh = useRefreshCharts(mlUserId)
  const { chart } = detail
  const main = chart.mainAttributeId
  const fields = rowFieldsFor(spec, chart.measureType as MeasureType | null)
  const [savedName, setSavedName] = useState(chart.name)
  const [name, setName] = useState(chart.name)
  // Valores gravados e editados por linha. Linha ainda não tocada (ou que
  // chegou do servidor depois, ao recarregar) usa o valor do Mercado Livre.
  const [baseline, setBaseline] = useState<Record<string, ChartRowDraft>>({})
  const [rows, setRows] = useState<Record<string, ChartRowDraft>>({})
  const [newRows, setNewRows] = useState<ChartRowDraft[]>([])
  const fromServer = (rowId: string) =>
    rowDraftFromChart(chart.rows.find((r) => r.id === rowId)?.values ?? {}, fields)
  const baseOf = (rowId: string) => baseline[rowId] ?? fromServer(rowId)
  const draftOf = (rowId: string) => rows[rowId] ?? baseOf(rowId)

  const changes = chart.rows
    .map((r) => ({ id: r.id, values: changedCells(baseOf(r.id), draftOf(r.id)) }))
    .filter((c) => Object.keys(c.values).length > 0)
  const pendingNew = newRows
    .map((row) => ({ row, values: cleanRow(row) }))
    .filter((r) => Object.keys(r.values).length > 0)
  const nameChanged = name.trim() !== savedName
  const dirty = nameChanged || changes.length > 0 || pendingNew.length > 0

  const queryClient = useQueryClient()
  const refreshList = () =>
    queryClient.invalidateQueries({ queryKey: listingKeys.accountSizeCharts(mlUserId) })

  // Uma chamada por mudança; o que já foi gravado sai da lista, para tentar de
  // novo só o que faltou se o ML recusar no meio.
  const save = useMutation({
    mutationFn: async () => {
      let last: AccountSizeChartDetail | null = null
      if (nameChanged) {
        last = await listingsApi.renameSizeChart(mlUserId, chart.id, name)
        setSavedName(name.trim())
      }
      for (const change of changes) {
        last = await listingsApi.updateSizeChartRow(mlUserId, chart.id, change.id, change.values)
        const saved = { ...baseOf(change.id), ...change.values }
        setBaseline((prev) => ({ ...prev, [change.id]: saved }))
      }
      for (const { row, values } of pendingNew) {
        last = await listingsApi.addSizeChartRow(mlUserId, chart.id, values)
        setNewRows((prev) => prev.filter((r) => r !== row))
      }
      return last
    },
    onSuccess: (last) => {
      if (last) refresh(last)
      toast.success('Tabela de medidas atualizada no Mercado Livre')
      onDone()
    },
    onError: () => {
      // Parte pode ter sido gravada: a lista mostra o estado atual.
      void refreshList()
    },
  })

  const setCell = (rowId: string, id: string, value: string) =>
    setRows((prev) => ({ ...prev, [rowId]: { ...(prev[rowId] ?? baseOf(rowId)), [id]: value } }))
  // Ao digitar o tamanho, listas vazias com valor de mesmo nome (ex.:
  // Equivalências "XG") são preenchidas, como na criação.
  const setNewCell = (index: number, id: string, value: string) =>
    setNewRows((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row
        const next = { ...row, [id]: value }
        return id === main ? fillListMatches(next, fields, main) : next
      }),
    )

  return (
    <>
      <DialogHeader>
        <DialogTitle>{readOnly ? chart.name : 'Editar tabela de medidas'}</DialogTitle>
        <DialogDescription>
          {[detail.gender?.name, detail.brand && `marca ${detail.brand}`]
            .filter(Boolean)
            .join(', ')}
          {readOnly
            ? '.'
            : `. Corrija as medidas ou inclua tamanhos (medidas em ${measureUnits(fields)}). O Mercado Livre não deixa apagar um tamanho nem trocar o nome de um tamanho já criado.${usageNote(chart.usedBy.length)}`}
        </DialogDescription>
      </DialogHeader>
      <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-1">
        {!readOnly && (
          <Field className="max-w-md">
            <FieldLabel htmlFor="chart-name">Nome da tabela</FieldLabel>
            <Input
              id="chart-name"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
        )}
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                {fields.map((field) => (
                  <ColumnHead key={field.id} field={field} spec={spec} mainAttributeId={main} />
                ))}
                {!readOnly && (
                  <TableHead className="w-10">
                    <span className="sr-only">Remover</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {chart.rows.map((row) => (
                <TableRow key={row.id}>
                  {fields.map((field) => (
                    <TableCell key={field.id} className="p-1.5">
                      {field.id === main || readOnly ? (
                        <span className="px-2 text-sm font-medium">
                          {row.values[field.id] || '—'}
                        </span>
                      ) : (
                        <CellInput
                          field={field}
                          value={draftOf(row.id)[field.id] ?? ''}
                          onChange={(value) => setCell(row.id, field.id, value)}
                          label={`${fieldLabel(field)}, tamanho ${row.values[main] ?? ''}`}
                        />
                      )}
                    </TableCell>
                  ))}
                  {!readOnly && <TableCell />}
                </TableRow>
              ))}
              {newRows.map((row, index) => (
                <TableRow key={`new-${index}`} className="bg-muted/40">
                  {fields.map((field) => (
                    <TableCell key={field.id} className="p-1.5">
                      <CellInput
                        field={field}
                        value={row[field.id] ?? ''}
                        onChange={(value) => setNewCell(index, field.id, value)}
                        label={`${fieldLabel(field)}, tamanho novo ${index + 1}`}
                      />
                    </TableCell>
                  ))}
                  <TableCell className="p-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remover tamanho novo ${index + 1}`}
                      onClick={() => setNewRows((prev) => prev.filter((_, i) => i !== index))}
                    >
                      <X />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {!readOnly && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setNewRows((prev) => [...prev, {}])}
            disabled={chart.rows.length + newRows.length >= spec.maxRows}
          >
            <Plus />
            Incluir tamanho
          </Button>
        )}
      </div>
      <ErrorAlert error={save.error} fallback="Não foi possível salvar a tabela." />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {readOnly ? 'Fechar' : 'Cancelar'}
        </Button>
        {!readOnly && (
          <Button type="button" onClick={() => save.mutate()} disabled={!dirty || save.isPending}>
            {save.isPending && <LoaderCircle className="animate-spin" />}
            Salvar no Mercado Livre
          </Button>
        )}
      </DialogFooter>
    </>
  )
}

function usageNote(count: number): string {
  if (count === 0) return ''
  return count === 1
    ? ' A alteração vale para o anúncio que usa a tabela.'
    : ` A alteração vale para os ${count} anúncios que usam a tabela.`
}
