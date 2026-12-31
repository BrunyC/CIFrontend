import type { ReactNode } from 'react'
import { BackButton } from '@/components/layout/back-button'
import { cn } from '@/lib/utils'

interface PageHeaderProps {
  title: ReactNode
  description?: ReactNode
  /** Botões à direita do título. */
  actions?: ReactNode
  /** Conteúdo acima do título (ex.: link para a lista). Sem ele, aparece o "Voltar" para a tela anterior. */
  eyebrow?: ReactNode
  /** Selos ao lado do título (status, canal). Ficam fora do h1: o título lido é só o texto. */
  badges?: ReactNode
  className?: string
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  badges,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn('space-y-2', className)}>
      {eyebrow ?? <BackButton />}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          {badges ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
              {badges}
            </div>
          ) : (
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          )}
          {description && <p className="text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}
