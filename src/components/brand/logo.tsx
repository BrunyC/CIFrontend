import { cn } from '@/lib/utils'

export const APP_NAME = 'Cardoso Integrações'

interface LogoProps {
  className?: string
  /** `inverted` para fundos coloridos (texto claro). */
  variant?: 'default' | 'inverted'
  /** Só o ícone (menu lateral recolhido). */
  compact?: boolean
}

/**
 * Símbolo da marca ("C de conexão", escolhido em 31/12/2026): C aberto com um ponto
 * verde entrando. O mesmo desenho está em `public/favicon.svg` e na `og-image.png`.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8 shrink-0', className)} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-brand" />
      <path
        d="M22.4 10.4 A8.2 8.2 0 1 0 22.4 21.6"
        fill="none"
        stroke="#fff"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="22.6" cy="16" r="3" className="fill-mark" />
    </svg>
  )
}

export function Logo({ className, variant = 'default', compact = false }: LogoProps) {
  const inverted = variant === 'inverted'
  return (
    <div className={cn('flex items-center gap-2 font-semibold', className)}>
      <LogoMark />
      <span className={cn('whitespace-nowrap', inverted && 'text-white', compact && 'sr-only')}>
        {APP_NAME}
      </span>
    </div>
  )
}
