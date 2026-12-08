import { cn } from '@/lib/utils'

/** Faixa fina com as cores da marca (azul e verde). */
export function BrandStripe({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('h-1 w-full bg-linear-to-r from-primary via-cta to-info', className)}
    />
  )
}
