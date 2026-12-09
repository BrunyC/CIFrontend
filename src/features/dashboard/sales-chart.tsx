import { useState } from 'react'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { niceMax, type DailySales } from './dashboard-api'

const GRID_STEPS = [1, 0.5, 0]

/** "2026-12-09" → "09/12". */
function shortDate(date: string): string {
  const [, m, d] = date.split('-')
  return `${d}/${m}`
}

/** "2026-12-09" → "qua., 09 de dez.". */
function longDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  })
}

/** Valor curto para o eixo: R$ 1,2 mil, R$ 15 mil. */
function axisMoney(cents: number): string {
  const reais = cents / 100
  if (reais >= 1000) {
    return `R$ ${(reais / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`
  }
  return `R$ ${reais.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
}

/**
 * Receita por dia (barras de uma cor). Passar o mouse ou focar uma barra
 * mostra o dia, a receita e os pedidos; a tabela escondida serve aos leitores
 * de tela.
 */
export function SalesChart({ days }: { days: DailySales[] }) {
  const [active, setActive] = useState<number | null>(null)
  const max = niceMax(Math.max(...days.map((d) => d.revenue)))
  const current = active === null ? null : days[active]

  return (
    <div className="flex h-full flex-col">
      <div className="relative flex min-h-56 flex-1 gap-3">
        {/* Eixo Y */}
        <div className="flex w-16 shrink-0 flex-col justify-between pb-6 text-right text-[11px] text-muted-foreground tabular-nums">
          {GRID_STEPS.map((s) => (
            <span key={s} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {axisMoney(max * s)}
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          {/* Grade */}
          <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
            {GRID_STEPS.map((s) => (
              <div
                key={s}
                className={cn(
                  'border-t',
                  s === 0 ? 'border-border' : 'border-dashed border-border/60',
                )}
              />
            ))}
          </div>

          {/* Barras */}
          <div
            className="absolute inset-x-0 top-0 bottom-6 flex items-end gap-0.5"
            onMouseLeave={() => setActive(null)}
            aria-hidden
          >
            {days.map((day, i) => {
              const height = (day.revenue / max) * 100
              return (
                <div
                  key={day.date}
                  className="group relative flex h-full flex-1 items-end"
                  onMouseEnter={() => setActive(i)}
                >
                  <div
                    className={cn(
                      'w-full rounded-t-[4px] bg-primary transition-[opacity,height] duration-500',
                      day.revenue > 0 && 'min-h-1',
                      active !== null && active !== i && 'opacity-40',
                    )}
                    style={{ height: `${height}%` }}
                  />
                </div>
              )
            })}
          </div>

          {/* Dica */}
          {current && active !== null && (
            <div
              className={cn(
                'pointer-events-none absolute top-0 z-10 rounded-lg bg-popover px-3 py-2 text-xs shadow-lg ring-1 ring-foreground/10',
                // Perto das bordas a dica não centraliza, para não sair do gráfico.
                active < 3
                  ? ''
                  : active > days.length - 4
                    ? '-translate-x-full'
                    : '-translate-x-1/2',
              )}
              style={{ left: `${((active + 0.5) / days.length) * 100}%` }}
            >
              <p className="font-medium first-letter:uppercase">{longDate(current.date)}</p>
              <p className="mt-0.5 font-semibold tabular-nums">{formatMoney(current.revenue)}</p>
              <p className="text-muted-foreground">
                {current.orders} {current.orders === 1 ? 'pedido' : 'pedidos'}
              </p>
            </div>
          )}

          {/* Eixo X: uma data por semana */}
          <div className="absolute inset-x-0 bottom-0 flex h-5 text-[11px] text-muted-foreground">
            {days.map((day, i) => (
              <span key={day.date} className="relative flex-1">
                {/* Uma data por semana, sem encostar em "Hoje". */}
                {((i % 7 === 0 && i < days.length - 4) || i === days.length - 1) && (
                  <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">
                    {i === days.length - 1 ? 'Hoje' : shortDate(day.date)}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>

      <table className="sr-only">
        <caption>Vendas por dia nos últimos 30 dias</caption>
        <thead>
          <tr>
            <th>Dia</th>
            <th>Receita</th>
            <th>Pedidos</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date}>
              <td>{shortDate(d.date)}</td>
              <td>{formatMoney(d.revenue)}</td>
              <td>{d.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
