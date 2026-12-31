import { NavLink } from 'react-router'
import { can } from '@/features/auth/permissions'
import { useAuth } from '@/features/auth/use-auth'
import { hasFeature } from '@/features/plan/features'
import { cn } from '@/lib/utils'
import { NAV_GROUPS, type NavItem } from './nav-items'
import { useNavCounters, type NavCounter } from './use-nav-counters'

interface SidebarNavProps {
  /** Chamado ao clicar num item (usado para fechar o menu no celular). */
  onNavigate?: () => void
  /** Só ícones: títulos dos grupos viram divisórias e contadores viram um ponto. */
  collapsed?: boolean
}

export function SidebarNav({ onNavigate, collapsed = false }: SidebarNavProps) {
  const counters = useNavCounters()
  const { me } = useAuth()
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        (!item.permission || can(me, item.permission)) &&
        (!item.feature || hasFeature(me, item.feature)),
    ),
  })).filter((group) => group.items.length > 0)
  return (
    <nav className={cn('flex flex-col', collapsed ? 'gap-3' : 'gap-5')} aria-label="Menu principal">
      {groups.map((group, i) => (
        <div key={group.title ?? i} className="flex flex-col gap-1">
          {group.title &&
            (collapsed ? (
              <div className="mx-2 mb-2 border-t" role="separator" aria-label={group.title} />
            ) : (
              <p className="truncate px-3 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
                {group.title}
              </p>
            ))}
          {group.items.map((item) => (
            <SidebarItem
              key={item.to}
              item={item}
              counter={counters[item.to]}
              onNavigate={onNavigate}
              collapsed={collapsed}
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
  collapsed,
}: {
  item: NavItem
  counter?: NavCounter
  onNavigate?: () => void
  collapsed: boolean
}) {
  const layout = collapsed ? 'justify-center px-0' : 'gap-3 px-3'
  // Recolhido, o nome aparece como dica ao passar o mouse.
  const hint = collapsed
    ? [label, soon ? 'em breve' : counter?.label].filter(Boolean).join(' · ')
    : undefined

  return soon ? (
    <span
      className={cn(
        'flex cursor-not-allowed items-center rounded-md py-2 text-sm text-muted-foreground/60',
        layout,
      )}
      aria-disabled
      title={hint}
    >
      <Icon className="size-4" aria-hidden />
      <span className={cn('whitespace-nowrap', collapsed && 'sr-only')}>{label}</span>
      {!collapsed && (
        <span className="ml-auto rounded-full bg-warning/50 px-2 py-0.5 text-[10px] font-medium text-warning-foreground">
          Em breve
        </span>
      )}
    </span>
  ) : (
    <NavLink
      to={to}
      end={to === '/'}
      onClick={onNavigate}
      title={hint}
      className={({ isActive }) =>
        cn(
          'relative flex items-center rounded-md border border-transparent py-2 text-sm font-medium transition-colors',
          layout,
          isActive
            ? // Sem fundo: borda azul, texto claro, ícone azul e marcador verde.
              'border-primary/60 font-semibold text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-full before:bg-cta'
            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={cn('size-4 shrink-0', isActive && 'text-primary')} aria-hidden />
          <span className={cn('whitespace-nowrap', collapsed && 'sr-only')}>{label}</span>
          {counter &&
            (collapsed ? (
              <span
                className={cn(
                  'absolute top-1 right-1.5 size-2 rounded-full',
                  counter.tone === 'action' ? 'bg-cta' : 'bg-warning',
                )}
              >
                <span className="sr-only"> ({counter.label})</span>
              </span>
            ) : (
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
            ))}
        </>
      )}
    </NavLink>
  )
}
