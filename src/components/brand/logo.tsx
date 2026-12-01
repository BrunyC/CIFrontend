import { Boxes } from 'lucide-react'
import { cn } from '@/lib/utils'

export const APP_NAME = 'Cardoso Integrações'

interface LogoProps {
  className?: string
  /** `inverted` para fundos coloridos (texto e ícone claros). */
  variant?: 'default' | 'inverted'
}

export function Logo({ className, variant = 'default' }: LogoProps) {
  const inverted = variant === 'inverted'
  return (
    <div className={cn('flex items-center gap-2 font-semibold', className)}>
      <span
        className={cn(
          'flex size-8 items-center justify-center rounded-lg',
          inverted ? 'bg-primary-foreground/15 text-primary-foreground' : 'bg-primary text-primary-foreground',
        )}
      >
        <Boxes className="size-4.5" aria-hidden />
      </span>
      <span className={cn(inverted && 'text-primary-foreground')}>{APP_NAME}</span>
    </div>
  )
}
