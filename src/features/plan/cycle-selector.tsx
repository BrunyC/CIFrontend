import { cn } from '@/lib/utils'
import type { BillingCycle, BillingCycleDefinition } from './plan-api'

/** Escolha do período (mensal, trimestral, semestral, anual) com o desconto de cada um. */
export function CycleSelector({
  cycles,
  value,
  onChange,
  variant = 'app',
  className,
}: {
  cycles: BillingCycleDefinition[]
  value: BillingCycle
  onChange: (cycle: BillingCycle) => void
  /** `landing`: sobre o fundo azul-marinho da página inicial. */
  variant?: 'app' | 'landing'
  className?: string
}) {
  const landing = variant === 'landing'
  return (
    <div
      role="group"
      aria-label="Período da assinatura"
      className={cn(
        'inline-flex flex-wrap gap-1 rounded-lg p-1',
        landing ? 'bg-white/5 ring-1 ring-white/10' : 'bg-muted',
        className,
      )}
    >
      {cycles.map((c) => {
        const active = c.id === value
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(c.id)}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2',
              landing
                ? active
                  ? 'bg-white text-navy focus-visible:ring-white/60'
                  : 'text-white/75 hover:text-white focus-visible:ring-white/60'
                : active
                  ? 'bg-background text-foreground shadow-sm focus-visible:ring-ring'
                  : 'text-muted-foreground hover:text-foreground focus-visible:ring-ring',
            )}
          >
            {c.name}
            {c.discountPercent > 0 && (
              <span
                className={cn(
                  'rounded px-1 text-xs font-semibold',
                  landing
                    ? active
                      ? 'bg-mark text-navy'
                      : 'bg-mark/20 text-mark'
                    : 'bg-success/15 text-success',
                )}
              >
                −{c.discountPercent}%
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
