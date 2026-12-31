import {
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Plug,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useBlingAccounts,
  useMeliAccounts,
  useNuvemshopStores,
} from '@/features/integrations/use-integrations'
import { cn } from '@/lib/utils'
import { integrationRows, type IntegrationState } from './overview'

const STATE: Record<IntegrationState, { icon: LucideIcon; className: string; label: string }> = {
  ok: { icon: CircleCheck, className: 'text-success', label: 'Funcionando' },
  warning: { icon: TriangleAlert, className: 'text-warning', label: 'Atenção' },
  error: { icon: CircleAlert, className: 'text-destructive', label: 'Com problema' },
}

/** Lista sem carregar ainda: undefined; canal fora do ar ou não configurado: vazia. */
function listOf<T>(q: { data?: T[]; isError: boolean }): T[] | undefined {
  return q.data ?? (q.isError ? [] : undefined)
}

/** Cada conta de canal e ERP ligada, com o que está com problema primeiro. */
export function IntegrationsCard() {
  const meli = listOf(useMeliAccounts())
  const nuvemshop = listOf(useNuvemshopStores())
  const bling = listOf(useBlingAccounts())
  const loading = !meli || !nuvemshop || !bling
  const rows = loading ? [] : integrationRows({ meli, nuvemshop, bling })

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div className="space-y-1">
          <CardTitle>Integrações</CardTitle>
          <CardDescription>Canais de venda e ERP ligados à empresa.</CardDescription>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/integracoes">
            Gerenciar
            <ArrowRight />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Plug className="size-6" aria-hidden />
            </span>
            <p className="text-sm text-muted-foreground">
              Nenhum canal conectado. Conecte o Mercado Livre ou a Nuvemshop para receber os pedidos
              aqui.
            </p>
            <Button size="sm" asChild>
              <Link to="/integracoes">Conectar um canal</Link>
            </Button>
          </div>
        ) : (
          <ul className="-mx-2 space-y-1">
            {rows.map((row) => {
              const { icon: Icon, className, label } = STATE[row.state]
              return (
                <li key={row.id}>
                  <Link
                    to="/integracoes"
                    className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent/50"
                  >
                    <Icon className={cn('size-5 shrink-0', className)} aria-label={label} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {row.name}
                        <span className="font-normal text-muted-foreground"> · {row.channel}</span>
                      </span>
                      <span
                        className={cn(
                          'block truncate text-xs',
                          row.state === 'ok' ? 'text-muted-foreground' : className,
                        )}
                      >
                        {row.detail}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
