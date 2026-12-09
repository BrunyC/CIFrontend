import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'
import { NAV_GROUPS, type NavItem } from './nav-items'
import { useNavCounters, type NavCounter } from './use-nav-counters'

interface SidebarNavProps {
  /** Chamado ao clicar num item (usado para fechar o menu no celular). */
  onNavigate?: () => void
}

export function SidebarNav({ onNavigate }: SidebarNavProps) {
  const counters = useNavCounters()
  return (
    <nav className="flex flex-col gap-5" aria-label="Menu principal">
      {NAV_GROUPS.map((group, i) => (
        <div key={group.title ?? i} className="flex flex-col gap-1">
          {group.title && (
            <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
              {group.title}
            </p>
          )}
          {group.items.map((item) => (
            <SidebarItem
              key={item.to}
              item={item}
              counter={counters[item.to]}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ))}
    </nav>
  )
}

function SidebarItem({
  item: { label, to, icon: Icon, soon },
  counter,
  onNavigate,
}: {
  item: NavItem
  counter?: NavCounter
  onNavigate?: () => void
}) {
  return soon ? (
    <span
      className="flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground/60"
      aria-disabled
    >
      <Icon className="size-4" aria-hidden />
      {label}
      <span className="ml-auto rounded-full bg-warning/50 px-2 py-0.5 text-[10px] font-medium text-warning-foreground">
        Em breve
      </span>
    </span>
  ) : (
    <NavLink
      to={to}
      end={to === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'relative flex items-center gap-3 rounded-md border border-transparent px-3 py-2 text-sm font-medium transition-colors',
          isActive
            ? // Sem fundo: borda verde, texto escuro, ícone verde e marcador amarelo.
              'border-primary/60 font-semibold text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-full before:bg-cta'
            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={cn('size-4', isActive && 'text-primary')} aria-hidden />
          {label}
          {counter && (
            <span
              title={counter.label}
              className={cn(
                'ml-auto min-w-5 rounded-full px-1.5 py-0.5 text-center text-[11px] leading-none font-semibold tabular-nums',
                counter.tone === 'action'
                  ? 'bg-cta text-cta-foreground'
                  : 'bg-warning/20 text-warning',
              )}
            >
              {counter.count}
              <span className="sr-only"> ({counter.label})</span>
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}
