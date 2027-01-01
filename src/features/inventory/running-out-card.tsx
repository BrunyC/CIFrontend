import { TrendingDown } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useCompanyProfile } from '@/features/company/use-company'
import { dailySalesText, daysLeftText } from './running-out'
import { useRunningOut } from './use-inventory'

/**
 * Estoque acabando pelo ritmo de vendas, com quanto comprar para 30 dias.
 * Sem item acabando, não aparece.
 */
export function RunningOutCard({
  limit = 8,
  showLink = false,
}: {
  limit?: number
  showLink?: boolean
}) {
  const company = useCompanyProfile()
  const days = company.data?.automations.stock.alertDays
  const list = useRunningOut(days)
  const items = list.data ?? []
  if (!items.length) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingDown className="size-4 text-muted-foreground" />
          Estoque acabando
        </CardTitle>
        <CardDescription>
          {items.length === 1 ? '1 produto acaba' : `${items.length} produtos acabam`} em até{' '}
          {days === 1 ? '1 dia' : `${days} dias`} pelas vendas dos últimos 30 dias. A sugestão de
          compra cobre mais 30 dias.
        </CardDescription>
        {showLink && (
          <CardAction>
            <Link to="/compras" className="text-sm underline-offset-4 hover:underline">
              Compras
            </Link>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {items.slice(0, limit).map((item) => (
            <li key={item.variantId} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {item.productName}
                  {item.label && <span className="text-muted-foreground"> · {item.label}</span>}
                </p>
                <p className="text-muted-foreground">
                  {item.sku} · {item.available} disponível · {dailySalesText(item.dailySales)}
                </p>
              </div>
              <Badge variant={item.daysLeft <= 0 ? 'destructive' : 'secondary'}>
                {daysLeftText(item.daysLeft)}
              </Badge>
              <span className="w-28 text-right text-muted-foreground">
                Comprar ~{item.suggestedReorder}
              </span>
            </li>
          ))}
        </ul>
        {items.length > limit && (
          <p className="pt-2 text-sm text-muted-foreground">
            E mais {items.length - limit} {items.length - limit === 1 ? 'produto' : 'produtos'}.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
