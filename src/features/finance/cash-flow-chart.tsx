import { useState } from 'react'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { balanceScale } from './cash-flow'
import type { CashFlowDay } from './finance-api'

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

/** Valor curto para o eixo: R$ 1,2 mil, -R$ 500. */
function axisMoney(cents: number): string {
  const reais = cents / 100
  const sign = reais < 0 ? '-' : ''
  const abs = Math.abs(reais)
  return abs >= 1000
    ? `${sign}R$ ${(abs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`
    : `${sign}R$ ${abs.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
}

/*
 * Cores validadas (dataviz): no claro, os tokens primary e destructive; no
 * escuro, tons um pouco mais escuros que os tokens para ficar na faixa de
 * luminosidade sobre o azul-marinho.
 */
const POSITIVE = 'bg-primary dark:bg-[oklch(0.68_0.14_255)]'
const NEGATIVE = 'bg-destructive dark:bg-[oklch(0.66_0.19_22)]'

/**
 * Saldo acumulado dia a dia: barras acima do zero quando sobra, abaixo
 * quando falta. Passar o mouse mostra entradas, saídas e o saldo do dia; a
 * tabela escondida serve aos leitores de tela.
 */
export function CashFlowChart({ days }: { days: CashFlowDay[] }) {
  const [active, setActive] = useState<number | null>(null)
  const scale = balanceScale(days.map((d) => d.balance))
  const range = scale.top + scale.bottom
  const current = active === null ? null : days[active]
  const labelEvery = days.length <= 15 ? 2 : 7

  const ticks = [
    ...(scale.top > 0 ? [{ value: scale.top, at: 0 }] : []),
    { value: 0, at: scale.zero },
    ...(scale.bottom > 0 ? [{ value: -scale.bottom, at: 1 }] : []),
  ]

  return (
    <div className="flex h-full flex-col">
      <div className="relative flex min-h-64 flex-1 gap-3">
        {/* Eixo Y */}
        <div className="relative w-16 shrink-0 pb-6 text-right text-[11px] text-muted-foreground tabular-nums">
          <div className="relative h-full">
            {ticks.map((t) => (
              <span
                key={t.value}
                className="absolute right-0 -translate-y-1/2"
                style={{ top: `${t.at * 100}%` }}
              >
                {axisMoney(t.value)}
              </span>
            ))}
          </div>
        </div>

        <div className="relative min-w-0 flex-1">
          {/* Grade: zero sólido, extremos tracejados */}
          <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6">
            {ticks.map((t) => (
              <div
                key={t.value}
                className={cn(
                  'absolute inset-x-0 border-t',
                  t.value === 0 ? 'border-foreground/40' : 'border-dashed border-border/60',
                )}
                style={{ top: `${t.at * 100}%` }}
              />
            ))}
          </div>

          {/* Barras */}
          <div
            className="absolute inset-x-0 top-0 bottom-6 flex gap-0.5"
            onMouseLeave={() => setActive(null)}
            aria-hidden
          >
            {days.map((day, i) => {
              const size = (Math.abs(day.balance) / range) * 100
              const positive = day.balance >= 0
              return (
                <div
                  key={day.date}
                  className="relative h-full flex-1"
                  onMouseEnter={() => setActive(i)}
                >
                  {day.balance !== 0 && (
                    <div
                      className={cn(
                        'absolute inset-x-0 min-h-1 transition-[opacity,height] duration-500',
                        positive ? `rounded-t-[4px] ${POSITIVE}` : `rounded-b-[4px] ${NEGATIVE}`,
                        active !== null && active !== i && 'opacity-40',
                      )}
                      style={
                        positive
                          ? { bottom: `${(1 - scale.zero) * 100}%`, height: `${size}%` }
                          : { top: `${scale.zero * 100}%`, height: `${size}%` }
                      }
                    />
                  )}
                </div>
              )
            })}
          </div>

          {/* Dica */}
          {current && active !== null && (
            <div
              className={cn(
                'pointer-events-none absolute top-0 z-10 min-w-44 rounded-lg bg-popover px-3 py-2 text-xs shadow-lg ring-1 ring-foreground/10',
                active < 3
                  ? ''
                  : active > days.length - 4
                    ? '-translate-x-full'
                    : '-translate-x-1/2',
              )}
              style={{ left: `${((active + 0.5) / days.length) * 100}%` }}
            >
              <p className="font-medium first-letter:uppercase">
                {active === 0 ? 'Hoje' : longDate(current.date)}
              </p>
              <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 tabular-nums">
                <dt className="text-muted-foreground">Entra</dt>
                <dd className="text-right">{formatMoney(current.in)}</dd>
                <dt className="text-muted-foreground">Sai</dt>
                <dd className="text-right">{formatMoney(-current.out)}</dd>
                <dt className="font-medium">{current.balance < 0 ? 'Falta' : 'Sobra'}</dt>
                <dd className="text-right font-semibold">{formatMoney(current.balance)}</dd>
              </dl>
            </div>
          )}

          {/* Eixo X */}
          <div className="absolute inset-x-0 bottom-0 flex h-5 text-[11px] text-muted-foreground">
            {days.map((day, i) => (
              <span key={day.date} className="relative flex-1">
                {(i === 0 || (i % labelEvery === 0 && i < days.length - 2)) && (
                  <span
                    className={cn(
                      'absolute whitespace-nowrap',
                      i === 0 ? 'left-0' : 'left-1/2 -translate-x-1/2',
                    )}
                  >
                    {i === 0 ? 'Hoje' : shortDate(day.date)}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>

      <table className="sr-only">
        <caption>Saldo previsto por dia</caption>
        <thead>
          <tr>
            <th>Dia</th>
            <th>Entradas</th>
            <th>Saídas</th>
            <th>Saldo acumulado</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date}>
              <td>{shortDate(d.date)}</td>
              <td>{formatMoney(d.in)}</td>
              <td>{formatMoney(d.out)}</td>
              <td>{formatMoney(d.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
