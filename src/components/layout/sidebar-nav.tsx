import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'
import { NAV_ITEMS } from './nav-items'

interface SidebarNavProps {
  /** Chamado ao clicar num item (usado para fechar o menu no celular). */
  onNavigate?: () => void
}

export function SidebarNav({ onNavigate }: SidebarNavProps) {
  return (
    <nav className="flex flex-col gap-1" aria-label="Menu principal">
      {NAV_ITEMS.map(({ label, to, icon: Icon, soon }) =>
        soon ? (
          <span
            key={to}
            className="flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground/60"
            aria-disabled
          >
            <Icon className="size-4" aria-hidden />
            {label}
            <span className="ml-auto rounded-full bg-warning/30 px-2 py-0.5 text-[10px] font-medium text-warning-foreground">
              Em breve
            </span>
          </span>
        ) : (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'relative flex items-center gap-3 rounded-md border border-transparent px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? // Sem fundo: borda verde, texto escuro, ícone verde e marcador amarelo.
                    'border-primary/60 font-semibold text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-full before:bg-warning'
                  : 'text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={cn('size-4', isActive && 'text-primary')} aria-hidden />
                {label}
              </>
            )}
          </NavLink>
        ),
      )}
    </nav>
  )
}
