import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, ImageDown, LoaderCircle, TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { catalogApi } from './catalog-api'
import { catalogKeys } from './use-catalog'

/**
 * Acompanha o download das fotos da planilha, feito em segundo plano pelo
 * servidor. Atualiza a cada 2 s até terminar e lista os links que falharam.
 */
export function ImageImportProgress({ importId }: { importId: string }) {
  const queryClient = useQueryClient()
  const status = useQuery({
    queryKey: [...catalogKeys.all, 'image-import', importId],
    queryFn: ({ signal }) => catalogApi.imageImportStatus(importId, signal),
    refetchInterval: (query) => (query.state.data?.finished ? false : 2000),
  })
  const data = status.data
  const finished = data?.finished ?? false

  // Quando termina, as listas de produtos passam a mostrar as fotos.
  useEffect(() => {
    if (finished) void queryClient.invalidateQueries({ queryKey: catalogKeys.lists() })
  }, [finished, queryClient])

  if (!data) {
    return (
      <Card>
        <CardContent className="flex items-center gap-3 py-6 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" />
          Preparando o download das fotos...
        </CardContent>
      </Card>
    )
  }

  const processed = data.done + data.failed
  const percent = data.total ? Math.round((processed / data.total) * 100) : 100

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {finished ? (
            data.failed > 0 ? (
              <TriangleAlert className="size-5 text-warning-foreground" />
            ) : (
              <CircleCheck className="size-5 text-success" />
            )
          ) : (
            <ImageDown className="size-5 text-info" />
          )}
          {finished ? 'Fotos baixadas' : 'Baixando fotos'}
        </CardTitle>
        <CardDescription>
          {finished
            ? `${data.done} de ${data.total} fotos adicionadas aos produtos.`
            : `${processed} de ${data.total}. Você pode sair desta tela: o download continua no servidor.`}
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

        {data.failures.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium">
              {data.failures.length === 1
                ? '1 foto não pôde ser baixada'
                : `${data.failures.length} fotos não puderam ser baixadas`}
              . Corrija o link na planilha ou adicione a foto pela tela do produto.
            </p>
            <div className="max-h-72 overflow-auto rounded-lg border">
              <Table>
                <TableHeader className="sticky top-0 bg-background">
                  <TableRow>
                    <TableHead className="w-20">Linha</TableHead>
                    <TableHead>Produto</TableHead>
                    <TableHead>Link</TableHead>
                    <TableHead>Motivo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.failures.map((f) => (
                    <TableRow key={`${f.url}-${f.lines.join()}`} className="align-top">
                      <TableCell className="text-muted-foreground tabular-nums">
                        {f.lines.join(', ')}
                      </TableCell>
                      <TableCell className="max-w-48 truncate">{f.product}</TableCell>
                      <TableCell className="max-w-64 truncate font-mono text-xs" title={f.url}>
                        {f.url}
                      </TableCell>
                      <TableCell className="text-sm whitespace-normal text-muted-foreground">
                        {f.error}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
