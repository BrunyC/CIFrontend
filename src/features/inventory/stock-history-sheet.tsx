import { History, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { MovementView, StockRow } from './inventory-api'
import { formatDelta, formatQuantity, HISTORY_LABELS } from './stock-movement'
import { useStockHistory } from './use-inventory'

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
})

interface StockHistorySheetProps {
  /** SKU cujo histórico é mostrado; null fecha. */
  row: StockRow | null
  onClose: () => void
  onMove: (row: StockRow) => void
}

export function StockHistorySheet({ row, onClose, onMove }: StockHistorySheetProps) {
  return (
    <Sheet open={!!row} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="sm:max-w-md">
        {row && <HistoryPanel key={row.variantId} row={row} onMove={onMove} />}
      </SheetContent>
    </Sheet>
  )
}

function HistoryPanel({ row, onMove }: { row: StockRow; onMove: (row: StockRow) => void }) {
  const query = useStockHistory(row.variantId)
  const items = query.data?.pages.flatMap((p) => p.items) ?? []
  const total = query.data?.pages[0]?.total ?? 0

  return (
    <>
      <SheetHeader className="border-b">
        <SheetTitle className="flex items-center gap-2">
          <History className="size-4" aria-hidden />
          Histórico do estoque
        </SheetTitle>
        <SheetDescription className="sr-only">
          Movimentações do SKU {row.sku}, das mais recentes para as mais antigas.
        </SheetDescription>
        <div className="flex items-center gap-3 pt-2">
          <ProductThumbnail url={row.imageUrl} alt={row.productName} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{row.productName}</p>
            <p className="truncate text-xs text-muted-foreground">
              <span className="font-mono">{row.sku}</span>
              {row.label && ` · ${row.label}`}
            </p>
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold tabular-nums">{formatQuantity(row.onHand ?? 0)}</p>
            <p className="text-xs text-muted-foreground">em estoque</p>
          </div>
        </div>
        <Button size="sm" className="mt-2 w-full" onClick={() => onMove(row)}>
          Movimentar
        </Button>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {query.isError ? (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>
              {query.error instanceof ApiError
                ? query.error.message
                : 'Não foi possível carregar o histórico.'}
            </AlertDescription>
          </Alert>
        ) : !query.data ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Nenhuma movimentação ainda. Registre a primeira entrada para começar.
          </p>
        ) : (
          <>
            <ol className="divide-y">
              {items.map((m) => (
                <MovementItem key={m.id} movement={m} />
              ))}
            </ol>
            {query.hasNextPage && (
              <Button
                variant="outline"
                size="sm"
                className="mt-3 w-full"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {query.isFetchingNextPage && <LoaderCircle className="animate-spin" />}
                Carregar mais ({items.length} de {total})
              </Button>
            )}
          </>
        )}
      </div>
    </>
  )
}

function MovementItem({ movement: m }: { movement: MovementView }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <Badge variant={m.type === 'count' ? 'outline' : 'secondary'}>
            {HISTORY_LABELS[m.type]}
          </Badge>
          <time className="text-xs text-muted-foreground" dateTime={m.createdAt}>
            {dateFormat.format(new Date(m.createdAt))}
          </time>
        </div>
        {m.orderId ? (
          <Link to={`/pedidos/${m.orderId}`} className="text-sm text-primary hover:underline">
            Pedido #{m.orderNumber}
          </Link>
        ) : (
          m.note && <p className="text-sm break-words">{m.note}</p>
        )}
      </div>
      <div className="text-right">
        <p
          className={cn(
            'font-medium tabular-nums',
            m.quantity > 0 ? 'text-success' : m.quantity < 0 ? 'text-destructive' : '',
          )}
        >
          {formatDelta(m.quantity)}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          saldo {formatQuantity(m.onHandAfter)}
        </p>
      </div>
    </li>
  )
}
