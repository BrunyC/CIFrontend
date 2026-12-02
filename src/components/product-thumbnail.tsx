import { ImageIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ProductThumbnailProps {
  url: string | null | undefined
  alt: string
  className?: string
}

/** Miniatura quadrada do produto; mostra um ícone quando não há foto. */
export function ProductThumbnail({ url, alt, className }: ProductThumbnailProps) {
  return (
    <span
      className={cn(
        'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted text-muted-foreground',
        className,
      )}
    >
      {url ? (
        <img src={url} alt={alt} loading="lazy" className="size-full object-cover" />
      ) : (
        <ImageIcon className="size-1/2" aria-hidden />
      )}
    </span>
  )
}
