import { ChevronRight } from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { cn } from '@/lib/utils'
import { BreadcrumbContext, useBreadcrumbContext } from './breadcrumb-context'
import { breadcrumbTrail } from './breadcrumb-trail'
import { sectionFor } from './nav-items'

/** Guarda o nome da tela de detalhe (ex.: "#37") informado pela própria tela. */
export function BreadcrumbProvider({ children }: { children: ReactNode }) {
  const [detail, setDetail] = useState<string | null>(null)
  return (
    <BreadcrumbContext.Provider value={{ detail, setDetail }}>
      {children}
    </BreadcrumbContext.Provider>
  )
}

/** Caminho da tela atual na barra superior: "Pedidos › #37". */
export function Breadcrumbs({ className }: { className?: string }) {
  const { pathname, search } = useLocation()
  const { detail } = useBreadcrumbContext()
  const section = sectionFor(pathname)
  const trail = breadcrumbTrail(pathname, search, detail)
  if (!section || trail.length === 0) return null

  const Icon = section.icon
  return (
    <nav aria-label="Você está em" className={cn('min-w-0', className)}>
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {trail.map((crumb, i) => {
          const last = i === trail.length - 1
          return (
            <Fragment key={`${crumb.label}-${i}`}>
              {i > 0 && (
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/70" aria-hidden />
              )}
              <li className={cn('flex min-w-0 items-center gap-2', !last && 'shrink-0')}>
                {i === 0 && <Icon className="size-4 shrink-0 text-primary" aria-hidden />}
                {crumb.to && !last ? (
                  <Link
                    to={crumb.to}
                    className="font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    className="truncate font-medium text-foreground"
                    aria-current={last ? 'page' : undefined}
                  >
                    {crumb.label}
                  </span>
                )}
              </li>
            </Fragment>
          )
        })}
      </ol>
    </nav>
  )
}
