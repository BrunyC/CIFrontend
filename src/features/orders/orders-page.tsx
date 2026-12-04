import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  ShoppingCart,
  TriangleAlert,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { ApiError } from '@/lib/api'
import { formatMoney } from '@/lib/money'
import type { OrderStatus, OrderSummary } from './orders-api'
import { OrderStatusBadge } from './order-status-badge'
import { CHANNEL_LABELS, STATUS_LABELS, STATUS_TABS } from './order-status'
import { useOrders } from './use-orders'

const PAGE_SIZE = 20

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function OrdersPage() {
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status') as OrderStatus | null
  const status = statusParam && STATUS_TABS.includes(statusParam) ? statusParam : undefined
  const from = params.get('de') ?? ''
  const to = params.get('ate') ?? ''
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const [search, setSearch] = useState(params.get('busca') ?? '')
  const debouncedSearch = useDebouncedValue(search.trim())

  /** Atualiza os filtros na URL. Mudar filtro volta para a página 1. */
  function updateParams(changes: Record<string, string | null>) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        if (!('pagina' in changes)) next.delete('pagina')
        return next
      },
      { replace: true },
    )
  }

  // A busca digitada vai para a URL depois do debounce.
  useEffect(() => {
    if (debouncedSearch !== (params.get('busca') ?? '')) {
      updateParams({ busca: debouncedSearch || null })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só reage à busca
  }, [debouncedSearch])

  const query = useOrders({
    search: params.get('busca') ?? undefined,
    status,
    from: from || undefined,
    to: to || undefined,
    page,
    pageSize: PAGE_SIZE,
  })
  const data = query.data
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const filtered = !!params.get('busca') || !!status || !!from || !!to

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
          <div className="grid gap-1">
            <Label htmlFor="orders-from" className="text-xs text-muted-foreground">
              De
            </Label>
            <Input
              id="orders-from"
              type="date"
              className="w-40"
              value={from}
              max={to || undefined}
              onChange={(e) => updateParams({ de: e.target.value || null })}
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="orders-to" className="text-xs text-muted-foreground">
              Até
            </Label>
            <Input
              id="orders-to"
              type="date"
              className="w-40"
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
        </div>
      </div>

      <div className="-mx-1 overflow-x-auto overflow-y-hidden px-1 py-1">
        <Tabs
          value={status ?? 'todos'}
          onValueChange={(v) => updateParams({ status: v === 'todos' ? null : v })}
        >
          <TabsList>
            <TabsTrigger value="todos">
              Todos <Count value={data?.counts.all} />
            </TabsTrigger>
            {STATUS_TABS.map((s) => (
              <TabsTrigger key={s} value={s}>
                {STATUS_LABELS[s]} <Count value={data?.counts[s]} />
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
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
      ) : data.items.length === 0 ? (
        filtered ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              Nenhum pedido encontrado com esses filtros.
            </CardContent>
          </Card>
        ) : (
          <EmptyOrders />
        )
      ) : (
        <>
          <OrdersTable orders={data.items} stale={query.isPlaceholderData} />
          <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
            <span>
              {data.total} {data.total === 1 ? 'pedido' : 'pedidos'}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={page <= 1}
                  onClick={() => updateParams({ pagina: String(page - 1) })}
                  aria-label="Página anterior"
                >
                  <ChevronLeft />
                </Button>
                <span>
                  Página {page} de {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={page >= totalPages}
                  onClick={() => updateParams({ pagina: String(page + 1) })}
                  aria-label="Próxima página"
                >
                  <ChevronRight />
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function Count({ value }: { value: number | undefined }) {
  if (!value) return null
  return <span className="text-muted-foreground tabular-nums">{value}</span>
}

function OrdersTable({ orders, stale }: { orders: OrderSummary[]; stale: boolean }) {
  const navigate = useNavigate()
  return (
    <Card className={stale ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
      <CardContent className="px-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">Pedido</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead className="hidden md:table-cell">Itens</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="pr-6 text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((o) => (
              <TableRow
                key={o.id}
                className="cursor-pointer"
                onClick={() => navigate(`/pedidos/${o.id}`)}
              >
                <TableCell className="pl-6">
                  <Link
                    to={`/pedidos/${o.id}`}
                    className="font-medium hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    #{o.number}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {dateTime.format(new Date(o.createdAt))} · {CHANNEL_LABELS[o.channel]}
                  </p>
                </TableCell>
                <TableCell className="max-w-48 truncate">{o.customerName}</TableCell>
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
                <TableCell>
                  <OrderStatusBadge status={o.status} />
                </TableCell>
                <TableCell className="pr-6 text-right font-medium whitespace-nowrap tabular-nums">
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
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <ShoppingCart className="size-6" aria-hidden />
        </span>
        <div className="space-y-1">
          <p className="font-medium">Nenhum pedido ainda</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Os pedidos dos canais aparecem aqui quando a integração estiver ligada. Enquanto isso,
            lance vendas de balcão ou WhatsApp como pedido manual.
          </p>
        </div>
        <Button asChild>
          <Link to="/pedidos/novo">
            <Plus />
            Lançar pedido manual
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}
