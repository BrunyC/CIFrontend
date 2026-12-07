import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { SALES_CHANNELS, type SalesChannel } from '@/lib/sales-channels'

/** Selo do canal de venda (ex.: "● Mercado Livre"). */
export function ChannelBadge({
  channel,
  className,
}: {
  channel: SalesChannel
  className?: string
}) {
  const info = SALES_CHANNELS[channel]
  return (
    <Badge variant="outline" className={cn('font-normal', className)}>
      <span className={cn('size-2 shrink-0 rounded-full', info.colorClass)} aria-hidden />
      {info.label}
    </Badge>
  )
}
