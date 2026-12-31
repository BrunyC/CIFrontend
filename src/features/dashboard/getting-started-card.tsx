import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CircleCheck, Circle, Rocket, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/features/auth/use-auth'
import { catalogApi } from '@/features/catalog/catalog-api'
import { catalogKeys } from '@/features/catalog/use-catalog'
import { nfeApi } from '@/features/fiscal/nfe-api'
import { useMeliAccounts, useNuvemshopStores } from '@/features/integrations/use-integrations'
import { listingsApi } from '@/features/listings/listings-api'
import { ordersApi } from '@/features/orders/orders-api'
import { cn } from '@/lib/utils'
import { gettingStartedSteps } from './overview'

const HIDDEN_KEY = 'cardoso:primeiros-passos-ocultos'

function hiddenFor(tenantId: string): boolean {
  try {
    return localStorage.getItem(`${HIDDEN_KEY}:${tenantId}`) === '1'
  } catch {
    return false
  }
}

/**
 * Passos para a conta começar a vender. Some quando todos estão feitos ou
 * quando a pessoa fecha (vale para este navegador e esta empresa).
 */
export function GettingStartedCard() {
  const { me } = useAuth()
  const tenantId = me?.tenant.id ?? ''
  const [hidden, setHidden] = useState(() => hiddenFor(tenantId))

  const nfe = useQuery({
    queryKey: ['nfe-pending'],
    queryFn: ({ signal }) => nfeApi.pending(signal),
    enabled: !hidden,
  })
  const products = useQuery({
    queryKey: catalogKeys.list({ pageSize: 1 }),
    queryFn: ({ signal }) => catalogApi.list({ pageSize: 1 }, signal),
    enabled: !hidden,
  })
  const listings = useQuery({
    queryKey: ['meli-listings', 'counts'],
    queryFn: ({ signal }) => listingsApi.list({ pageSize: 1 }, signal),
    enabled: !hidden,
  })
  const orders = useQuery({
    queryKey: ['orders', 'list', { pageSize: 1 }],
    queryFn: ({ signal }) => ordersApi.list({ pageSize: 1 }, signal),
    enabled: !hidden,
  })
  const accounts = useMeliAccounts()
  const stores = useNuvemshopStores()
  // Canal fora do ar ou não configurado (503) não pode travar o passo do canal.
  const accountList = accounts.data ?? (accounts.isError ? [] : undefined)
  const storeList = stores.data ?? (stores.isError ? [] : undefined)

  const steps = gettingStartedSteps({
    companyIssues: nfe.data?.company.filter((i) => i.scope === 'company').length,
    certificateIssues: nfe.data?.company.filter((i) => i.scope === 'certificate').length,
    channelConnected:
      accountList && storeList
        ? [...accountList, ...storeList].some((c) => c.status === 'active')
        : undefined,
    products: products.data?.total,
    publishedListings: listings.data?.scopeCounts.published,
    orders: orders.data?.counts.all,
  })

  if (hidden || !steps) return null
  const done = steps.filter((s) => s.done).length
  if (done === steps.length) return null
  const next = steps.find((s) => !s.done)

  function hide() {
    try {
      localStorage.setItem(`${HIDDEN_KEY}:${tenantId}`, '1')
    } catch {
      // Sem armazenamento: só esconde até recarregar.
    }
    setHidden(true)
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-mark/15 text-mark">
            <Rocket className="size-5" aria-hidden />
          </span>
          <div className="space-y-1">
            <CardTitle>Primeiros passos</CardTitle>
            <CardDescription>
              {done} de {steps.length} concluídos. Complete para vender por todos os canais.
            </CardDescription>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={hide} aria-label="Ocultar primeiros passos">
          <X />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          className="h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Primeiros passos concluídos"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={done}
        >
          <div
            className="h-full rounded-full bg-mark transition-[width] duration-700"
            style={{ width: `${(done / steps.length) * 100}%` }}
          />
        </div>
        <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.done ? CircleCheck : Circle
            return (
              <li key={step.id}>
                <Link
                  to={step.to}
                  className={cn(
                    'group flex h-full items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/50',
                    step === next && 'border-mark/60 bg-mark/5',
                  )}
                >
                  <Icon
                    className={cn(
                      'mt-0.5 size-5 shrink-0',
                      step.done ? 'text-success' : 'text-muted-foreground',
                    )}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        'block text-sm font-medium',
                        step.done && 'text-muted-foreground line-through',
                      )}
                    >
                      {step.label}
                      <span className="sr-only">{step.done ? ' (concluído)' : ' (pendente)'}</span>
                    </span>
                    <span className="block text-xs text-muted-foreground">{step.description}</span>
                  </span>
                  {!step.done && (
                    <ArrowRight
                      className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  )}
                </Link>
              </li>
            )
          })}
        </ol>
      </CardContent>
    </Card>
  )
}
