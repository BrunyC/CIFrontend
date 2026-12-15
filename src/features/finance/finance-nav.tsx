import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'

const LINKS = [
  { to: '/financeiro', label: 'Vendas e recebimentos', end: true },
  { to: '/financeiro/contas-a-pagar', label: 'Contas a pagar', end: false },
  { to: '/financeiro/fluxo-de-caixa', label: 'Fluxo de caixa', end: false },
]

/** Abas do Financeiro: vendas, contas e a previsão das duas juntas. */
export function FinanceNav() {
  return (
    <nav aria-label="Seções do financeiro" className="flex gap-1 border-b">
      {LINKS.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          end={l.end}
          className={({ isActive }) =>
            cn(
              '-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )
          }
        >
          {l.label}
        </NavLink>
      ))}
    </nav>
  )
}
