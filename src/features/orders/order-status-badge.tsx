import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { OrderStatus } from './orders-api'
import { STATUS_LABELS, STATUS_TONE, type StatusTone } from './order-status'

const TONE_CLASSES: Record<StatusTone, string> = {
  warning: 'border-warning/50 text-foreground [&>span]:bg-warning',
  info: 'border-info/50 text-foreground [&>span]:bg-info',
  success: 'border-success/50 text-foreground [&>span]:bg-success',
  muted: 'text-muted-foreground [&>span]:bg-muted-foreground',
  destructive: 'border-destructive/40 text-foreground [&>span]:bg-destructive',
}

export function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus
  className?: string
}) {
  return (
    <Badge variant="outline" className={cn(TONE_CLASSES[STATUS_TONE[status]], className)}>
      <span className="size-1.5 rounded-full" aria-hidden />
      {STATUS_LABELS[status]}
    </Badge>
  )
}
