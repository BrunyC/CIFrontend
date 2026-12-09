import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardContent } from '@/components/ui/card'

/**
 * Tela vazia de uma lista que ainda não tem nada: ícone, explicação do que
 * aparece ali e o próximo passo (botões em `actions`).
 */
export function EmptyState({
  icon: Icon,
  title,
  children,
  actions,
}: {
  icon: LucideIcon
  title: string
  /** Explicação curta. */
  children?: ReactNode
  actions?: ReactNode
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icon className="size-6" aria-hidden />
        </span>
        <div className="space-y-1">
          <p className="font-medium">{title}</p>
          {children && <p className="max-w-md text-sm text-muted-foreground">{children}</p>}
        </div>
        {actions && <div className="flex flex-wrap justify-center gap-2">{actions}</div>}
      </CardContent>
    </Card>
  )
}
