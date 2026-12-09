import { useQuery } from '@tanstack/react-query'
import { CircleCheck, FileText, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ApiError } from '@/lib/api'
import { formatDocument } from '@/lib/brazil'
import { formatMoney } from '@/lib/money'
import { ORIGINS } from '@/features/catalog/product-form'
import { addressLines } from '@/features/orders/recipient'
import type { OrderDetail, PostalAddress } from '@/features/orders/orders-api'
import { nfeApi, type NfeIssue, type NfePreview } from './nfe-api'
import { NfeIssueList } from './nfe-issue-list'

const nfePreviewKey = (orderId: string, version: number) =>
  ['nfe-preview', orderId, version] as const

/**
 * Prévia da NF-e do pedido: o que a nota levaria e o que falta para emitir.
 * Não emite nada (a emissão entra quando o provedor for contratado).
 */
export function NfePreviewCard({ order }: { order: OrderDetail }) {
  const [open, setOpen] = useState(false)
  const query = useQuery({
    // A versão muda a cada alteração do pedido (cliente corrigido etc.).
    queryKey: nfePreviewKey(order.id, order.version),
    queryFn: ({ signal }) => nfeApi.preview(order.id, signal),
  })
  const preview = query.data

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nota fiscal</CardTitle>
        {preview && (
          <CardAction>
            <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
              <FileText />
              Ver prévia
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {query.isError ? (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>
              {query.error instanceof ApiError
                ? query.error.message
                : 'Não foi possível montar a prévia da nota.'}
            </AlertDescription>
          </Alert>
        ) : !preview ? (
          <Skeleton className="h-16 w-full" />
        ) : (
          <>
            {preview.ready ? (
              <p className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <CircleCheck className="size-4" aria-hidden />
                Tudo pronto para emitir quando a emissão for ligada.
              </p>
            ) : (
              <div className="space-y-2">
                <p className="text-muted-foreground">
                  {preview.issues.length === 1
                    ? 'Falta 1 item para emitir:'
                    : `Faltam ${preview.issues.length} itens para emitir:`}
                </p>
                <NfeIssueList issues={preview.issues} />
              </div>
            )}
            <Warnings issues={preview.warnings} />
            <SummaryLine preview={preview} />
          </>
        )}
      </CardContent>
      {preview && <NfePreviewDialog preview={preview} open={open} onOpenChange={setOpen} />}
    </Card>
  )
}

function SummaryLine({ preview }: { preview: NfePreview }) {
  return (
    <p className="text-muted-foreground">
      Série {preview.series}, nº {preview.number} · {preview.operationNature}
      {preview.interstate !== null && (
        <> · {preview.interstate ? 'Venda para outro estado' : 'Venda no mesmo estado'}</>
      )}
    </p>
  )
}

const originLabel = (origin: number | null) =>
  origin === null ? '—' : (ORIGINS.find((o) => o.value === String(origin))?.label ?? origin)

function NfePreviewDialog({
  preview,
  open,
  onOpenChange,
}: {
  preview: NfePreview
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const hasShipping = preview.totals.shipping > 0
  const hasDiscount = preview.totals.discount > 0
  // Colunas antes do valor no rodapé (9 fixas, mais frete e desconto quando há).
  const span = 8 + Number(hasShipping) + Number(hasDiscount)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Prévia da NF-e
            <Badge variant={preview.ready ? 'secondary' : 'outline'}>
              {preview.ready ? 'Pronta' : 'Com pendências'}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Como a nota ficaria hoje. Nada é enviado à SEFAZ: a emissão entra depois.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 text-sm">
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-4">
            <Info label="Série" value={String(preview.series)} />
            <Info label="Número" value={String(preview.number)} />
            <Info label="Natureza da operação" value={preview.operationNature} wide />
            <Info
              label="Destino"
              value={
                preview.interstate === null
                  ? 'Depende dos estados da empresa e do cliente'
                  : preview.interstate
                    ? 'Venda para outro estado (CFOP de fora do estado de cada produto)'
                    : 'Venda no mesmo estado (CFOP do estado de cada produto)'
              }
              wide
            />
          </dl>

          <div className="grid gap-6 sm:grid-cols-2">
            <Party
              title="Emitente"
              name={preview.issuer.legalName}
              document={preview.issuer.document}
              extra={preview.issuer.stateRegistration && `IE ${preview.issuer.stateRegistration}`}
              address={preview.issuer.address}
            />
            <Party
              title="Destinatário"
              name={preview.recipient.name}
              document={preview.recipient.document}
              extra={preview.recipient.email}
              address={preview.recipient.address}
            />
          </div>

          <div className="overflow-x-auto rounded-md border">
            <Table>
              {/* Frete e desconto do pedido divididos entre os itens (como vão na nota). */}
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead>NCM</TableHead>
                  <TableHead>Origem</TableHead>
                  <TableHead>CFOP</TableHead>
                  <TableHead>CSOSN</TableHead>
                  <TableHead title="CST e classificação tributária (cClassTrib)">IBS/CBS</TableHead>
                  <TableHead className="text-right">Qtd.</TableHead>
                  <TableHead className="text-right">Unitário</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  {hasShipping && <TableHead className="text-right">Frete</TableHead>}
                  {hasDiscount && <TableHead className="text-right">Desconto</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.items.map((item) => (
                  <TableRow key={item.position}>
                    <TableCell className="max-w-64">
                      <p className="flex items-center gap-2">
                        <span className="truncate">{item.description}</span>
                        {item.kit && (
                          <Badge
                            variant="secondary"
                            title="O kit sai como um item só, com o NCM e a origem do cadastro do kit"
                          >
                            Kit
                          </Badge>
                        )}
                      </p>
                      {item.sku && (
                        <p className="font-mono text-xs text-muted-foreground">{item.sku}</p>
                      )}
                    </TableCell>
                    <Code value={item.ncm} />
                    <TableCell
                      className="max-w-40 truncate"
                      title={String(originLabel(item.origin))}
                    >
                      {item.origin ?? <Missing />}
                    </TableCell>
                    <Code value={item.cfop} />
                    <Code value={item.csosn} />
                    <Code
                      value={
                        item.ibsCbsCst && item.ibsCbsClassTrib
                          ? `${item.ibsCbsCst} / ${item.ibsCbsClassTrib}`
                          : null
                      }
                    />
                    <TableCell className="text-right tabular-nums">
                      {item.quantity} {item.unit}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {formatMoney(item.unitPrice)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {formatMoney(item.total)}
                    </TableCell>
                    {hasShipping && <Money value={item.shipping} />}
                    {hasDiscount && <Money value={-item.discount} />}
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter className="bg-transparent">
                <Total span={span} label="Produtos" value={preview.totals.products} />
                <Total span={span} label="Frete" value={preview.totals.shipping} />
                {preview.totals.discount > 0 && (
                  <Total span={span} label="Desconto" value={-preview.totals.discount} />
                )}
                <Total span={span} label="Total da nota" value={preview.totals.total} strong />
              </TableFooter>
            </Table>
          </div>

          {preview.additionalInfo && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase">
                Informações complementares
              </p>
              <p className="whitespace-pre-line">{preview.additionalInfo}</p>
            </div>
          )}

          {!preview.ready && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase">Pendências</p>
              <NfeIssueList issues={preview.issues} />
            </div>
          )}
          <Warnings issues={preview.warnings} />
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Avisos que ainda não impedem a emissão. */
function Warnings({ issues }: { issues: NfeIssue[] }) {
  if (issues.length === 0) return null
  return (
    <div className="space-y-2">
      <p className="text-muted-foreground">Avisos (ainda não impedem a emissão):</p>
      <NfeIssueList issues={issues} />
    </div>
  )
}

function Info({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  )
}

function Party({
  title,
  name,
  document,
  extra,
  address,
}: {
  title: string
  name: string | null
  document: string | null
  extra?: string | null
  address: PostalAddress | null
}) {
  const lines = address ? addressLines(address) : null
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-medium text-muted-foreground uppercase">{title}</p>
      <p className="font-medium">{name ?? <Missing />}</p>
      <p>{document ? formatDocument(document) : <Missing text="Sem CPF/CNPJ" />}</p>
      {extra && <p className="break-all text-muted-foreground">{extra}</p>}
      {lines ? (
        <>
          <p>{lines[0]}</p>
          <p className="text-muted-foreground">{lines[1]}</p>
        </>
      ) : (
        <Missing text="Sem endereço" />
      )}
    </div>
  )
}

function Code({ value }: { value: string | null }) {
  return <TableCell className="font-mono">{value ?? <Missing />}</TableCell>
}

function Missing({ text = 'Falta' }: { text?: string }) {
  return <span className="text-amber-700 dark:text-amber-400">{text}</span>
}

function Money({ value }: { value: number }) {
  return (
    <TableCell className="text-right whitespace-nowrap tabular-nums">
      {formatMoney(value)}
    </TableCell>
  )
}

function Total({
  label,
  value,
  strong,
  span,
}: {
  label: string
  value: number
  strong?: boolean
  span: number
}) {
  return (
    <TableRow className="border-0 hover:bg-transparent">
      <TableCell colSpan={span} className={strong ? 'text-right font-medium' : 'text-right'}>
        {label}
      </TableCell>
      <TableCell
        className={`text-right whitespace-nowrap tabular-nums ${strong ? 'font-semibold' : ''}`}
      >
        {formatMoney(value)}
      </TableCell>
    </TableRow>
  )
}
