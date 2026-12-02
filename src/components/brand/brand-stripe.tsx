import { cn } from '@/lib/utils'

/** Faixa fina com as cores da marca (verde, amarelo e azul). */
export function BrandStripe({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('h-1 w-full bg-linear-to-r from-primary via-warning to-info', className)}
    />
  )
}
