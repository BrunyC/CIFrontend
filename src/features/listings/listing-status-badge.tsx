import { CircleDot, PencilLine } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { LISTING_STATUS_LABELS, type ListingStatus } from './listings-api'

/** "Rascunho" (ainda não está no canal) ou a situação do anúncio publicado. */
export function ListingStatusBadge({ status }: { status: ListingStatus }) {
  if (status === 'draft') {
    return (
      <Badge variant="outline" className="border-dashed text-muted-foreground">
        <PencilLine />
        {LISTING_STATUS_LABELS.draft}
      </Badge>
    )
  }
  return (
    <Badge
      variant="outline"
      className={status === 'active' ? 'border-success/50' : 'text-muted-foreground'}
    >
      <CircleDot className={status === 'active' ? 'text-success' : undefined} />
      {LISTING_STATUS_LABELS[status]}
    </Badge>
  )
}
