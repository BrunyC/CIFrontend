import { Plus, Search, ShoppingCart, TriangleAlert, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { ColumnHeader } from '@/components/column-header'
import { DateRangeFilter } from '@/components/date-range-filter'
import { EmptyFilterResult } from '@/components/empty-filter-result'
import { EmptyState } from '@/components/empty-state'
import { ListFooter } from '@/components/list-footer'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useCan } from '@/features/auth/permissions'
import { ApiError } from '@/lib/api'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { BatchIssueBar } from './batch-issue-bar'
import {
  canBatchIssue,
  INVOICE_FILTER_LABELS,
  INVOICE_FILTERS,
  invoiceCell,
  MAX_BATCH_ISSUE,
  type InvoiceTone,
} from './order-invoice'
import type {
  OrderChannel,
  OrderInvoiceFilter,
  OrderSort,
  OrderStatus,
  OrderSummary,
} from './orders-api'
import { OrderStatusBadge } from './order-status-badge'
import { CHANNEL_LABELS, FILTER_CHANNELS, STATUS_LABELS, STATUS_TABS } from './order-status'
import {
  channelFilterOptions,
  MELI_ACCOUNT_PREFIX,
  useChannelAccounts,
  type ChannelAccounts,
} from './use-channel-accounts'
import { useOrders } from './use-orders'
import { dateTime } from '@/lib/dates'
import { useUrlFilters, useUrlSearch } from '@/hooks/use-url-filters'

const PAGE_SIZE = 20

/** Padrão: mais recentes primeiro (fica fora da URL). */
const DEFAULT_SORT: OrderSort = '-number'
const ORDER_SORTS: readonly string[] = [
  'number',
  '-number',
  'customer',
  '-customer',
  'total',
  '-total',
]
const CHANNELS = FILTER_CHANNELS

const NO_SELECTION: ReadonlyMap<string, OrderSummary> = new Map()

const INVOICE_TONES: Record<InvoiceTone, string> = {
  success: 'border-success text-success',
  warning: 'border-warning text-warning-foreground',
  destructive: 'border-destructive/50 text-destructive',
  muted: 'border-transparent text-muted-foreground',
}

export function OrdersPage() {
  const [params, updateParams] = useUrlFilters()
  const { search, setSearch } = useUrlSearch(params, updateParams)
  const statusParam = params.get('status') as OrderStatus | null
  const status = statusParam && STATUS_TABS.includes(statusParam) ? statusParam : undefined
  const from = params.get('de') ?? ''
  const to = params.get('ate') ?? ''
  const channelParam = params.get('canal') as OrderChannel | null
  const channel = channelParam && CHANNELS.includes(channelParam) ? channelParam : undefined
  // Conta do canal (?conta=<user_id do ML>): só junto com o canal Mercado Livre.
  const accountParam = params.get('conta')
  const account =
    channel === 'mercadolivre' && accountParam && /^\d{1,20}$/.test(accountParam)
      ? accountParam
      : undefined
  const accounts = useChannelAccounts()
  const sortParam = params.get('ordem')
  const sort: OrderSort =
    sortParam && ORDER_SORTS.includes(sortParam) ? (sortParam as OrderSort) : DEFAULT_SORT
  const invoiceParam = params.get('nota') as OrderInvoiceFilter | null
  const invoice = invoiceParam && INVOICE_FILTERS.includes(invoiceParam) ? invoiceParam : undefined
  // Vindo do alerta do painel: só os pedidos com reembolso pendente.
  const refund = params.get('reembolso') === 'pendente' ? ('pending' as const) : undefined
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const canIssue = useCan('invoices.issue')
  // Pedidos escolhidos para a emissão em lote: valem para os filtros e a
  // página em que foram escolhidos (mudou a URL, a seleção some).
  const viewKey = params.toString()
  const [selection, setSelection] = useState({ key: '', orders: NO_SELECTION })
  const selected = selection.key === viewKey ? selection.orders : NO_SELECTION
  const setSelected = (orders: Map<string, OrderSummary>) => setSelection({ key: viewKey, orders })

  const query = useOrders({
    search: params.get('busca') ?? undefined,
    status,
    channel,
    account,
    invoice,
    refund,
    sort,
    from: from || undefined,
    to: to || undefined,
    page,
    pageSize: PAGE_SIZE,
  })
  const data = query.data
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const filtered =
    !!params.get('busca') || !!status || !!channel || !!invoice || !!refund || !!from || !!to
  const eligible = canIssue ? (data?.items ?? []).filter(canBatchIssue) : []

  function toggle(order: OrderSummary, checked: boolean) {
    const next = new Map(selected)
    if (checked) next.set(order.id, order)
    else next.delete(order.id)
    setSelected(next)
  }

  function toggleAll(checked: boolean) {
    setSelected(
      checked ? new Map(eligible.slice(0, MAX_BATCH_ISSUE).map((o) => [o.id, o])) : new Map(),
    )
  }

  function changeSort(v: string) {
    updateParams({ ordem: v === DEFAULT_SORT ? null : v })
  }

  function clearFilters() {
    setSearch('')
    updateParams({
      busca: null,
      status: null,
      canal: null,
      conta: null,
      nota: null,
      de: null,
      ate: null,
    })
  }

  const allSelected = eligible.length > 0 && eligible.every((o) => selected.has(o.id))
  const head = (
    <>
      {canIssue && (
        <TableHead className="w-10 pl-6">
          <Checkbox
            aria-label="Selecionar os pedidos desta página que podem emitir nota"
            checked={allSelected ? true : selected.size > 0 ? 'indeterminate' : false}
            disabled={eligible.length === 0}
            onCheckedChange={(c) => toggleAll(c === true)}
          />
        </TableHead>
      )}
      <ColumnHeader
        label="Pedido"
        className={canIssue ? undefined : 'pl-6'}
        sort={{
          field: 'number',
          ascLabel: 'Mais antigos primeiro',
          descLabel: 'Mais recentes primeiro',
        }}
        currentSort={sort}
        onSortChange={changeSort}
        customFilter={{
          active: !!from || !!to,
          content: (
            <DateRangeFilter
              from={from || null}
              to={to || null}
              onChange={(de, ate) => updateParams({ de, ate })}
            />
          ),
        }}
      />
      <ColumnHeader
        label="Canal"
        className="hidden sm:table-cell"
        filter={{
          options: channelFilterOptions(accounts),
          value: account ? MELI_ACCOUNT_PREFIX + account : (channel ?? null),
          onChange: (v) =>
            v?.startsWith(MELI_ACCOUNT_PREFIX)
              ? updateParams({ canal: 'mercadolivre', conta: v.slice(MELI_ACCOUNT_PREFIX.length) })
              : updateParams({ canal: v, conta: null }),
          allLabel: 'Todos os canais',
        }}
      />
      <ColumnHeader
        label="Cliente"
        sort={{ field: 'customer', ascLabel: 'Cliente A → Z', descLabel: 'Cliente Z → A' }}
        currentSort={sort}
        onSortChange={changeSort}
      />
      <TableHead className="hidden md:table-cell">Itens</TableHead>
      <ColumnHeader
        label="Status"
        className="max-sm:hidden"
        filter={{
          options: STATUS_TABS.map((s) => ({ value: s, label: STATUS_LABELS[s] })),
          value: status ?? null,
          onChange: (v) => updateParams({ status: v }),
        }}
      />
      <ColumnHeader
        label="Nota"
        className="max-sm:hidden"
        filter={{
          options: INVOICE_FILTERS.map((v) => ({ value: v, label: INVOICE_FILTER_LABELS[v] })),
          value: invoice ?? null,
          onChange: (v) => updateParams({ nota: v }),
          allLabel: 'Todas',
        }}
      />
      <ColumnHeader
        label="Total"
        className="pr-6 text-right max-sm:hidden"
        align="end"
        sort={{ field: 'total', ascLabel: 'Menor total', descLabel: 'Maior total' }}
        currentSort={sort}
        onSortChange={changeSort}
      />
    </>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pedidos"
        description="Vendas de todos os canais num lugar só. A confirmação do pagamento baixa o estoque."
        actions={
          <Button asChild>
            <Link to="/pedidos/novo">
              <Plus />
              Novo pedido
            </Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <InputGroup className="lg:max-w-sm">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            placeholder="Número, cliente, produto ou SKU"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar pedidos"
          />
        </InputGroup>
        <div className="flex flex-wrap items-end gap-2 lg:ml-auto">
          <div className="grid gap-1 max-sm:basis-full">
            <Label htmlFor="orders-status" className="text-xs text-muted-foreground">
              Status
            </Label>
            <Select
              value={status ?? 'todos'}
              onValueChange={(v) => updateParams({ status: v === 'todos' ? null : v })}
            >
              <SelectTrigger id="orders-status" className="w-60 max-sm:w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">
                  Todos os status <Count value={data?.counts.all} />
                </SelectItem>
                {STATUS_TABS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABELS[s]} <Count value={data?.counts[s]} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {/* No celular as colunas Canal e Nota somem: os filtros delas vêm para cá. */}
          <div className="grid gap-1 sm:hidden max-sm:min-w-0 max-sm:basis-[calc(50%-0.25rem)] max-sm:grow">
            <Label htmlFor="orders-channel" className="text-xs text-muted-foreground">
              Canal
            </Label>
            <Select
              value={account ? MELI_ACCOUNT_PREFIX + account : (channel ?? 'todos')}
              onValueChange={(v) =>
                v.startsWith(MELI_ACCOUNT_PREFIX)
                  ? updateParams({
                      canal: 'mercadolivre',
                      conta: v.slice(MELI_ACCOUNT_PREFIX.length),
                    })
                  : updateParams({ canal: v === 'todos' ? null : v, conta: null })
              }
            >
              <SelectTrigger id="orders-channel" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os canais</SelectItem>
                {channelFilterOptions(accounts).map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1 sm:hidden max-sm:min-w-0 max-sm:basis-[calc(50%-0.25rem)] max-sm:grow">
            <Label htmlFor="orders-invoice" className="text-xs text-muted-foreground">
              Nota
            </Label>
            <Select
              value={invoice ?? 'todas'}
              onValueChange={(v) => updateParams({ nota: v === 'todas' ? null : v })}
            >
              <SelectTrigger id="orders-invoice" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas</SelectItem>
                {INVOICE_FILTERS.map((v) => (
                  <SelectItem key={v} value={v}>
                    {INVOICE_FILTER_LABELS[v]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1 max-sm:min-w-0 max-sm:basis-[calc(50%-0.25rem)] max-sm:grow">
            <Label htmlFor="orders-from" className="text-xs text-muted-foreground">
              De
            </Label>
            <Input
              id="orders-from"
              type="date"
              className="w-40 max-sm:w-full"
              value={from}
              max={to || undefined}
              onChange={(e) => updateParams({ de: e.target.value || null })}
            />
          </div>
          <div className="grid gap-1 max-sm:min-w-0 max-sm:basis-[calc(50%-0.25rem)] max-sm:grow">
            <Label htmlFor="orders-to" className="text-xs text-muted-foreground">
              Até
            </Label>
            <Input
              id="orders-to"
              type="date"
              className="w-40 max-sm:w-full"
              value={to}
              min={from || undefined}
              onChange={(e) => updateParams({ ate: e.target.value || null })}
            />
          </div>
          {(from || to) && (
            <Button variant="ghost" size="sm" onClick={() => updateParams({ de: null, ate: null })}>
              <X />
              Limpar datas
            </Button>
          )}
          {refund && (
            <Button variant="secondary" size="sm" onClick={() => updateParams({ reembolso: null })}>
              <X />
              Só reembolso pendente
            </Button>
          )}
        </div>
      </div>

      {query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar os pedidos.'}
          </AlertDescription>
        </Alert>
      ) : !data ? (
        <OrdersTableSkeleton />
      ) : data.items.length === 0 && !filtered ? (
        <EmptyOrders />
      ) : (
        <>
          {canIssue && (
            <BatchIssueBar
              selected={[...selected.values()]}
              onClear={() => setSelected(new Map())}
            />
          )}
          <OrdersTable
            orders={data.items}
            accounts={accounts}
            head={head}
            selection={
              canIssue
                ? {
                    selected,
                    canSelect: (o) =>
                      canBatchIssue(o) && (selected.has(o.id) || selected.size < MAX_BATCH_ISSUE),
                    onToggle: toggle,
                  }
                : undefined
            }
            empty={
              <EmptyFilterResult
                message="Nenhum pedido encontrado com esses filtros."
                onClear={clearFilters}
              />
            }
            stale={query.isPlaceholderData}
          />
          <ListFooter
            summary={
              <>
                {data.total} {data.total === 1 ? 'pedido' : 'pedidos'}
              </>
            }
            page={page}
            totalPages={totalPages}
            onPageChange={(p) => updateParams({ pagina: String(p) })}
          />
        </>
      )}
    </div>
  )
}

/** Conta do canal que vendeu, abaixo do nome do canal. */
function AccountName({ name }: { name: string | null }) {
  if (!name) return null
  return (
    <p className="max-w-40 truncate text-xs text-muted-foreground" title={name}>
      {name}
    </p>
  )
}

function Count({ value }: { value: number | undefined }) {
  if (!value) return null
  return <span className="text-muted-foreground tabular-nums">{value}</span>
}

function OrdersTable({
  orders,
  accounts,
  head,
  empty,
  stale,
  selection,
}: {
  orders: OrderSummary[]
  accounts: ChannelAccounts
  /** Seleção para a emissão em lote (só para quem pode emitir nota). */
  selection?: {
    selected: ReadonlyMap<string, OrderSummary>
    canSelect: (order: OrderSummary) => boolean
    onToggle: (order: OrderSummary, checked: boolean) => void
  }
  /** Cabeçalhos das colunas (ordenação e filtros ficam na página). */
  head: ReactNode
  /** Mostrado no lugar das linhas quando os filtros não encontram nada. */
  empty: ReactNode
  stale: boolean
}) {
  const navigate = useNavigate()
  return (
    <Card className={cn('transition-opacity xl:overflow-visible', stale && 'opacity-60')}>
      <CardContent className="px-0">
        <Table list>
          <TableHeader>
            <TableRow>{head}</TableRow>
          </TableHeader>
          <TableBody>
            {orders.length === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={100}>{empty}</TableCell>
              </TableRow>
            )}
            {orders.map((o) => (
              <TableRow
                key={o.id}
                className="cursor-pointer"
                onClick={() => navigate(`/pedidos/${o.id}`)}
              >
                {selection && (
                  <TableCell className="pl-6" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      aria-label={`Selecionar o pedido #${o.number}`}
                      checked={selection.selected.has(o.id)}
                      disabled={!selection.canSelect(o)}
                      onCheckedChange={(c) => selection.onToggle(o, c === true)}
                    />
                  </TableCell>
                )}
                <TableCell className={selection ? undefined : 'pl-6'}>
                  <Link
                    to={`/pedidos/${o.id}`}
                    className="inline-flex min-h-6 min-w-6 items-center font-medium hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    #{o.number}
                  </Link>
                  {o.inGroup && (
                    <span
                      className="ml-1.5 inline-flex align-[-2px] text-muted-foreground"
                      title="Comprado junto com outros pedidos (carrinho)"
                    >
                      <ShoppingCart className="size-3.5" aria-hidden />
                      <span className="sr-only">Carrinho</span>
                    </span>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {dateTime.format(new Date(o.createdAt))}
                  </p>
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {CHANNEL_LABELS[o.channel]}
                  <AccountName name={accounts.name(o.channel, o.channelAccountId)} />
                </TableCell>
                <TableCell className="max-w-48 sm:truncate max-sm:w-full max-sm:max-w-0 max-sm:pr-6">
                  <p className="truncate">{o.customerName}</p>
                  {/* No celular não cabem as colunas de status, nota e total: vão aqui. */}
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 sm:hidden">
                    <OrderStatusBadge status={o.status} />
                    {o.invoice && <InvoiceBadge order={o} />}
                    <span className="ml-auto font-medium whitespace-nowrap tabular-nums">
                      {formatMoney(o.total)}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="hidden max-w-80 md:table-cell">
                  <div className="flex items-center gap-3">
                    <ProductThumbnail
                      url={o.firstItem.imageUrl}
                      alt={o.firstItem.productName}
                      className="size-9"
                    />
                    <div className="min-w-0 text-sm">
                      <p className="truncate">
                        {o.firstItem.productName}
                        {o.firstItem.label && (
                          <span className="text-muted-foreground"> · {o.firstItem.label}</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {o.itemCount} {o.itemCount === 1 ? 'unidade' : 'unidades'}
                        {o.otherItems > 0 &&
                          ` · +${o.otherItems} ${o.otherItems === 1 ? 'produto' : 'produtos'}`}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="max-sm:hidden">
                  <OrderStatusBadge status={o.status} />
                </TableCell>
                <TableCell className="max-sm:hidden">
                  <InvoiceBadge order={o} />
                </TableCell>
                <TableCell className="pr-6 text-right font-medium whitespace-nowrap tabular-nums max-sm:hidden">
                  {formatMoney(o.total)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function OrdersTableSkeleton() {
  return (
    <Card>
      <CardContent className="space-y-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </CardContent>
    </Card>
  )
}

function EmptyOrders() {
  return (
    <EmptyState
      icon={ShoppingCart}
      title="Nenhum pedido ainda"
      actions={
        <Button asChild>
          <Link to="/pedidos/novo">
            <Plus />
            Lançar pedido manual
          </Link>
        </Button>
      }
    >
      Os pedidos dos canais aparecem aqui quando a integração estiver ligada. Enquanto isso, lance
      vendas de balcão ou WhatsApp como pedido manual.
    </EmptyState>
  )
}

function InvoiceBadge({ order }: { order: OrderSummary }) {
  const cell = invoiceCell(order.invoice)
  if (!order.invoice) return <span className="text-muted-foreground">{cell.label}</span>
  return (
    <Badge variant="outline" className={cn('whitespace-nowrap', INVOICE_TONES[cell.tone])}>
      {cell.label}
    </Badge>
  )
}
