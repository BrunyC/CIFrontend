import { CircleCheck, CircleX } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

/** Situação do rascunho: "Pronto" ou "N pendências". */
export function ReadinessBadge({ ready, count }: { ready: boolean; count: number }) {
  return ready ? (
    <Badge variant="outline" className="border-success/50 text-foreground">
      <CircleCheck className="text-success" />
      Pronto
    </Badge>
  ) : (
    <Badge variant="outline" className="border-destructive/40 text-foreground">
      <CircleX className="text-destructive" />
      {count === 1 ? '1 pendência' : `${count || ''} pendências`.trim()}
    </Badge>
  )
}
