import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Megaphone,
  TriangleAlert,
} from 'lucide-react'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { PageHeader } from '@/components/page-header'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { listingKeys, listingsApi, type BulkJob } from './listings-api'

/**
 * Acompanha a criação de rascunhos em lote, feita em segundo plano pelo
 * servidor. Atualiza a cada 2 s até terminar e mostra o que foi ignorado.
 */
export function BulkJobPage() {
  const { jobId = '' } = useParams()
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: listingKeys.bulkJob(jobId),
    queryFn: ({ signal }) => listingsApi.bulkJob(jobId, signal),
    refetchInterval: (q) => (q.state.data?.finished ? false : 2000),
  })
  const job = query.data
  const finished = job?.finished ?? false

  // Quando termina, as listas passam a mostrar os novos rascunhos.
  useEffect(() => {
    if (finished) void queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
  }, [finished, queryClient])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <Link
            to="/anuncios"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Anúncios
          </Link>
        }
        title="Criação de rascunhos em lote"
        description="Os rascunhos são criados já com categoria, título, preço, marca e modelo. Nada é publicado: os que tiverem pendências precisam ser completados antes."
      />

      {query.isError ? (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível consultar o lote.'}
          </AlertDescription>
        </Alert>
      ) : !job ? (
        <Card aria-label="Carregando lote">
          <CardHeader className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-2 w-full rounded-full" />
            <div className="grid grid-cols-3 gap-3">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <ProgressCard job={job} />
          {job.skipped + job.failed > 0 && <NotCreatedTable job={job} />}
        </>
      )}
    </div>
  )
}

function ProgressCard({ job }: { job: BulkJob }) {
  const processed = job.total - job.pending
  const percent = job.total ? Math.round((processed / job.total) * 100) : 100

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {job.finished ? (
            job.failed > 0 ? (
              <TriangleAlert className="size-5 text-warning-foreground" />
            ) : (
              <CircleCheck className="size-5 text-success" />
            )
          ) : (
            <Megaphone className="size-5 text-info" />
          )}
          {job.finished ? 'Lote concluído' : 'Criando rascunhos'}
        </CardTitle>
        <CardDescription>
          {job.finished
            ? summary(job)
            : `${processed} de ${job.total} produtos. Você pode sair desta tela: a criação continua no servidor.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          className="h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
        </div>
        <div className="grid grid-cols-3 gap-3 text-sm">
          <Stat label="Rascunhos criados" value={job.created} />
          <Stat label="Ignorados" value={job.skipped} />
          <Stat label="Com erro" value={job.failed} />
        </div>
        {job.finished && job.ready + job.incomplete > 0 && (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Stat label="Prontos para publicar" value={job.ready} tone="success" />
            <Stat label="Com pendências" value={job.incomplete} tone="warning" />
          </div>
        )}
        {job.finished && job.incomplete > 0 && (
          <Alert variant="warning">
            <TriangleAlert />
            <AlertDescription>
              {job.incomplete === 1
                ? '1 rascunho tem campos obrigatórios a completar (ex.: marca ou atributos da categoria) e só poderá ser publicado depois disso.'
                : `${job.incomplete} rascunhos têm campos obrigatórios a completar (ex.: marca ou atributos da categoria) e só poderão ser publicados depois disso.`}
            </AlertDescription>
          </Alert>
        )}
        {job.finished && job.ready + job.incomplete > 0 && (
          <div className="flex flex-wrap justify-end gap-2">
            {job.incomplete > 0 ? (
              <>
                <Button variant="outline" asChild>
                  <Link to={`/anuncios?lote=${job.id}`}>Ver todos do lote</Link>
                </Button>
                <Button asChild>
                  <Link to={`/anuncios/grade?lote=${job.id}&situacao=pendentes`}>
                    Completar os rascunhos com pendências
                    <ArrowRight />
                  </Link>
                </Button>
              </>
            ) : (
              <Button asChild>
                <Link to={`/anuncios?lote=${job.id}`}>
                  Revisar os rascunhos criados
                  <ArrowRight />
                </Link>
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function summary(job: BulkJob): string {
  const created = job.created === 1 ? '1 rascunho criado' : `${job.created} rascunhos criados`
  const situation =
    job.ready + job.incomplete > 0
      ? ` (${job.ready} ${job.ready === 1 ? 'pronto' : 'prontos'}, ${job.incomplete} com pendências)`
      : ''
  const parts = [created + situation]
  if (job.skipped) parts.push(job.skipped === 1 ? '1 ignorado' : `${job.skipped} ignorados`)
  if (job.failed) parts.push(job.failed === 1 ? '1 com erro' : `${job.failed} com erro`)
  return `${parts.join(', ')}.`
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone?: 'success' | 'warning'
}) {
  return (
    <div className="rounded-lg border px-3 py-2">
      <div
        className={cn(
          'text-xl font-semibold tabular-nums',
          value > 0 && tone === 'success' && 'text-success',
          value > 0 && tone === 'warning' && 'text-warning-foreground',
        )}
      >
        {value}
      </div>
      <div className="text-muted-foreground">{label}</div>
    </div>
  )
}

function NotCreatedTable({ job }: { job: BulkJob }) {
  const items = job.items.filter((i) => i.status === 'skipped' || i.status === 'failed')
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Produtos sem rascunho novo</CardTitle>
        <CardDescription>
          Produtos que já tinham rascunho foram ignorados para não duplicar anúncios.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">Produto</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead className="pr-6 text-right" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.productId}>
                <TableCell className="max-w-72 truncate pl-6">
                  {item.title ?? (
                    <Link to={`/produtos/${item.productId}`} className="hover:underline">
                      Abrir produto
                    </Link>
                  )}
                </TableCell>
                <TableCell className="whitespace-normal text-muted-foreground">
                  {item.status === 'failed' ? (
                    <span className="text-destructive">{item.message}</span>
                  ) : (
                    item.message
                  )}
                </TableCell>
                <TableCell className="pr-6 text-right">
                  {item.listingId && (
                    <Button variant="ghost" size="sm" asChild>
                      <Link to={`/anuncios/${item.listingId}`}>Ver rascunho</Link>
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
