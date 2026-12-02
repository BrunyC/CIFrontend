import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  Download,
  FileSpreadsheet,
  Info,
  LoaderCircle,
  Upload,
} from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiError } from '@/lib/api'
import { readTextFile } from '@/lib/csv'
import { cn } from '@/lib/utils'
import {
  catalogApi,
  type ImportReport,
  type ImportRow,
  type ImportRowResult,
  type ImportRowStatus,
} from './catalog-api'
import { ImageImportProgress } from './image-import-progress'
import { MAX_IMPORT_ROWS, parseProductSheet, TEMPLATE_URL } from './product-import'
import { catalogKeys } from './use-catalog'

type Stage =
  | { name: 'idle' }
  | { name: 'reading' }
  | { name: 'preview'; fileName: string; rows: ImportRow[]; report: ImportReport; ignoredColumns: string[] }
  | { name: 'importing'; fileName: string; rows: ImportRow[]; report: ImportReport; ignoredColumns: string[] }
  | { name: 'done'; fileName: string; report: ImportReport }

export function ImportProductsPage() {
  const [stage, setStage] = useState<Stage>({ name: 'idle' })
  const [error, setError] = useState<string | null>(null)
  const queryClient = useQueryClient()

  async function handleFile(file: File) {
    setError(null)
    setStage({ name: 'reading' })
    try {
      if (!/\.(csv|txt)$/i.test(file.name)) {
        throw new Error(
          'Envie um arquivo .csv. No Excel, use Arquivo > Salvar como > "CSV UTF-8 (delimitado por vírgulas)".',
        )
      }
      const { rows, ignoredColumns } = parseProductSheet(await readTextFile(file))
      const report = await catalogApi.previewImport(rows)
      setStage({ name: 'preview', fileName: file.name, rows, report, ignoredColumns })
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Não foi possível ler a planilha.',
      )
      setStage({ name: 'idle' })
    }
  }

  async function runImport() {
    if (stage.name !== 'preview') return
    setStage({ ...stage, name: 'importing' })
    try {
      const report = await catalogApi.importProducts(stage.rows)
      await queryClient.invalidateQueries({ queryKey: catalogKeys.all })
      setStage({ name: 'done', fileName: stage.fileName, report })
      const { products } = report.summary
      toast.success(
        products === 1 ? '1 produto importado' : `${products} produtos importados`,
      )
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível importar.')
      setStage({ ...stage, name: 'preview' })
    }
  }

  const reset = () => {
    setError(null)
    setStage({ name: 'idle' })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <Link
            to="/produtos"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Produtos
          </Link>
        }
        title="Importar produtos"
        description="Cadastre vários produtos de uma vez a partir de uma planilha."
      />

      {error && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {(stage.name === 'idle' || stage.name === 'reading') && (
        <UploadStep reading={stage.name === 'reading'} onFile={handleFile} />
      )}

      {(stage.name === 'preview' || stage.name === 'importing') && (
        <>
          {stage.ignoredColumns.length > 0 && (
            <Alert variant="info">
              <Info />
              <AlertDescription>
                Colunas ignoradas: {stage.ignoredColumns.join(', ')}.
              </AlertDescription>
            </Alert>
          )}
          <ReportView
            title={`Pré-visualização de ${stage.fileName}`}
            description="Nada foi gravado ainda. Confira e confirme a importação."
            report={stage.report}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={reset} disabled={stage.name === 'importing'}>
              Escolher outro arquivo
            </Button>
            <Button
              onClick={runImport}
              disabled={stage.report.summary.products === 0 || stage.name === 'importing'}
            >
              {stage.name === 'importing' ? <LoaderCircle className="animate-spin" /> : <Upload />}
              {stage.report.summary.products === 0
                ? 'Nada para importar'
                : `Importar ${plural(stage.report.summary.products, 'produto', 'produtos')}`}
            </Button>
          </div>
        </>
      )}

      {stage.name === 'done' && (
        <>
          <Alert variant="success">
            <CircleCheck />
            <AlertTitle>Importação concluída</AlertTitle>
            <AlertDescription>
              {plural(stage.report.summary.products, 'produto criado', 'produtos criados')} com{' '}
              {plural(stage.report.summary.variants, 'SKU', 'SKUs')}.
              {stage.report.summary.skipped + stage.report.summary.errors > 0 &&
                ' Veja abaixo as linhas que não foram importadas.'}
            </AlertDescription>
          </Alert>
          {stage.report.imageImportId && (
            <ImageImportProgress importId={stage.report.imageImportId} />
          )}
          <ReportView title={`Resultado de ${stage.fileName}`} report={stage.report} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={reset}>
              Importar outra planilha
            </Button>
            <Button asChild>
              <Link to="/produtos">Ver produtos</Link>
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

function UploadStep({ reading, onFile }: { reading: boolean; onFile: (file: File) => void }) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
      <Card>
        <CardHeader>
          <CardTitle>1. Prepare a planilha</CardTitle>
          <CardDescription>Use o modelo: uma linha por SKU.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
            <li>
              Obrigatórios: <strong className="text-foreground">produto</strong> e{' '}
              <strong className="text-foreground">sku</strong>.
            </li>
            <li>Linhas com o mesmo nome de produto viram um produto com variações.</li>
            <li>Produto simples: deixe atributos e valores vazios.</li>
            <li>Valores em reais, ex.: 49,90.</li>
            <li>
              Anúncio: modelo, condição (novo, usado, recondicionado), garantia ("90 dias",
              "12 meses" ou "sem garantia") e embalagem (peso em kg e medidas em cm).
            </li>
            <li>SKUs já cadastrados são ignorados.</li>
            <li>
              Fotos: coluna <strong className="text-foreground">imagens</strong> com os links,
              separados por <code>|</code>. Cada linha leva as fotos daquela variação; os links
              são baixados depois da importação.
            </li>
            <li>Kits são cadastrados pela tela, não pela planilha.</li>
            <li>Até {MAX_IMPORT_ROWS.toLocaleString('pt-BR')} linhas por arquivo.</li>
          </ul>
          <Button variant="outline" asChild>
            <a href={TEMPLATE_URL} download="modelo-produtos.csv">
              <Download />
              Baixar planilha-modelo
            </a>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Envie o arquivo</CardTitle>
          <CardDescription>
            No Excel, salve como "CSV UTF-8 (delimitado por vírgulas)".
          </CardDescription>
        </CardHeader>
        <CardContent>
          <label
            htmlFor={inputId}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const file = e.dataTransfer.files[0]
              if (file && !reading) onFile(file)
            }}
            className={cn(
              'flex min-h-48 cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-6 text-center transition-colors',
              dragging ? 'border-primary bg-primary/5' : 'hover:bg-muted/50',
              reading && 'pointer-events-none opacity-60',
            )}
          >
            {reading ? (
              <LoaderCircle className="size-8 animate-spin text-muted-foreground" />
            ) : (
              <FileSpreadsheet className="size-8 text-muted-foreground" />
            )}
            <span className="font-medium">
              {reading ? 'Analisando a planilha...' : 'Arraste o arquivo aqui ou clique para escolher'}
            </span>
            <span className="text-sm text-muted-foreground">Arquivo .csv</span>
          </label>
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            disabled={reading}
            onChange={(e) => {
              const file = e.target.files?.[0]
              // Permite escolher o mesmo arquivo de novo depois de corrigir.
              if (inputRef.current) inputRef.current.value = ''
              if (file) onFile(file)
            }}
          />
        </CardContent>
      </Card>
    </div>
  )
}

type Filter = 'all' | 'error' | 'skipped' | 'ok'

const STATUS: Record<ImportRowStatus, { label: string; className: string }> = {
  create: { label: 'Será criado', className: 'bg-secondary text-secondary-foreground' },
  created: { label: 'Criado', className: 'bg-success text-success-foreground' },
  skipped: { label: 'Ignorado', className: 'bg-warning/25 text-warning-foreground' },
  error: { label: 'Erro', className: 'bg-destructive/10 text-destructive' },
}

function ReportView({
  title,
  description,
  report,
}: {
  title: string
  description?: string
  report: ImportReport
}) {
  const { summary } = report
  const [filter, setFilter] = useState<Filter>(summary.errors > 0 ? 'error' : 'all')
  const rows = report.rows.filter((r) => matches(r, filter))

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-6">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Stat label={report.dryRun ? 'Produtos a criar' : 'Produtos criados'} value={summary.products} />
          <Stat label={report.dryRun ? 'SKUs a criar' : 'SKUs criados'} value={summary.variants} />
          <Stat label={report.dryRun ? 'Fotos a baixar' : 'Fotos em download'} value={summary.images} />
          <Stat label="Ignorados (SKU existente)" value={summary.skipped} tone="warning" />
          <Stat label="Com erro" value={summary.errors} tone="danger" />
        </dl>

        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList>
            <TabsTrigger value="all">Todas ({report.rows.length})</TabsTrigger>
            <TabsTrigger value="error">Com erro ({summary.errors})</TabsTrigger>
            <TabsTrigger value="skipped">Ignoradas ({summary.skipped})</TabsTrigger>
            <TabsTrigger value="ok">
              {report.dryRun ? 'A criar' : 'Criadas'} ({summary.variants})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma linha aqui.</p>
        ) : (
          <div className="max-h-[32rem] overflow-auto rounded-lg border">
            <Table>
              <TableHeader className="sticky top-0 bg-background">
                <TableRow>
                  <TableHead className="w-16">Linha</TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="min-w-64">Detalhe</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.line} className="align-top">
                    <TableCell className="text-muted-foreground tabular-nums">{r.line}</TableCell>
                    <TableCell className="max-w-56 truncate">{r.product || '—'}</TableCell>
                    <TableCell className="font-mono text-xs">{r.sku || '—'}</TableCell>
                    <TableCell>
                      <Badge className={STATUS[r.status].className}>{STATUS[r.status].label}</Badge>
                    </TableCell>
                    <TableCell className="text-sm whitespace-normal text-muted-foreground">
                      {r.message ??
                        (r.images ? `${plural(r.images, 'foto', 'fotos')} para baixar` : '')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone?: 'warning' | 'danger'
}) {
  return (
    <div className="rounded-lg border p-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          'text-2xl font-semibold tabular-nums',
          value > 0 && tone === 'warning' && 'text-warning-foreground',
          value > 0 && tone === 'danger' && 'text-destructive',
        )}
      >
        {value.toLocaleString('pt-BR')}
      </dd>
    </div>
  )
}

function matches(row: ImportRowResult, filter: Filter): boolean {
  if (filter === 'all') return true
  if (filter === 'ok') return row.status === 'create' || row.status === 'created'
  return row.status === filter
}

function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`
}
