import { Boxes } from 'lucide-react'
import { cn } from '@/lib/utils'

export const APP_NAME = 'Cardoso Integrações'

interface LogoProps {
  className?: string
  /** `inverted` para fundos coloridos (texto e ícone claros). */
  variant?: 'default' | 'inverted'
  /** Só o ícone (menu lateral recolhido). */
  compact?: boolean
}

export function Logo({ className, variant = 'default', compact = false }: LogoProps) {
  const inverted = variant === 'inverted'
  return (
    <div className={cn('flex items-center gap-2 font-semibold', className)}>
      <span
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-lg',
          inverted ? 'bg-white/15 text-mark' : 'bg-brand text-mark',
        )}
      >
        <Boxes className="size-4.5" aria-hidden />
      </span>
      <span className={cn('whitespace-nowrap', inverted && 'text-white', compact && 'sr-only')}>
        {APP_NAME}
      </span>
    </div>
  )
}
