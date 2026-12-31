import { useQuery } from '@tanstack/react-query'
import { LoaderCircle, Package2, Search, ShoppingCart } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ProductThumbnail } from '@/components/product-thumbnail'
import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command'
import { can } from '@/features/auth/permissions'
import { useAuth } from '@/features/auth/use-auth'
import { hasFeature } from '@/features/plan/features'
import { catalogApi } from '@/features/catalog/catalog-api'
import { OrderStatusBadge } from '@/features/orders/order-status-badge'
import { CHANNEL_LABELS } from '@/features/orders/order-status'
import { ordersApi } from '@/features/orders/orders-api'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { matchesQuery, menuShortcuts } from './command-menu-items'

const RESULTS = 5

/**
 * Busca geral (Ctrl+K / ⌘K): pedidos e produtos no servidor, telas do menu e
 * atalhos (novo pedido, novo produto...). Navega pelo teclado.
 */
export function CommandMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'flex h-9 items-center gap-2 rounded-lg border border-input bg-input/20 px-3 text-sm text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground',
          className,
        )}
        aria-label="Buscar (Ctrl+K)"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="hidden flex-1 truncate text-left whitespace-nowrap md:inline">
          Buscar pedido, produto, SKU…
        </span>
        <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-sans text-[11px] font-medium md:inline">
          Ctrl K
        </kbd>
      </button>

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Buscar"
        description="Busque pedidos, produtos e telas"
        className="sm:max-w-xl"
      >
        {open && <MenuContent onDone={() => setOpen(false)} />}
      </CommandDialog>
    </>
  )
}

function MenuContent({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate()
  const { me } = useAuth()
  const [search, setSearch] = useState('')
  const term = useDebouncedValue(search.trim(), 250)
  const searching = term.length >= 2

  const orders = useQuery({
    queryKey: ['command-menu', 'orders', term],
    queryFn: ({ signal }) => ordersApi.list({ search: term, pageSize: RESULTS }, signal),
    enabled: searching,
  })
  const products = useQuery({
    queryKey: ['command-menu', 'products', term],
    queryFn: ({ signal }) =>
      catalogApi.list({ search: term, pageSize: RESULTS, sort: 'name' }, signal),
    enabled: searching,
  })

  const go = (to: string) => {
    onDone()
    navigate(to)
  }
  const shortcuts = menuShortcuts(
    (p) => can(me, p),
    (f) => hasFeature(me, f),
  ).filter((s) => matchesQuery(s.keywords, search))
  const pages = shortcuts.filter((s) => s.kind === 'page')
  const actions = shortcuts.filter((s) => s.kind === 'action')
  const loading = searching && (orders.isFetching || products.isFetching)
  const orderItems = searching ? (orders.data?.items ?? []) : []
  const productItems = searching ? (products.data?.items ?? []) : []
  const nothing =
    !loading &&
    pages.length === 0 &&
    actions.length === 0 &&
    orderItems.length === 0 &&
    productItems.length === 0

  return (
    <Command shouldFilter={false} className="bg-popover">
      <CommandInput
        value={search}
        onValueChange={setSearch}
        placeholder="Número do pedido, cliente, produto, SKU ou tela…"
        autoFocus
      />
      <CommandList className="max-h-[min(28rem,60vh)]">
        {loading && (
          <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
            Buscando…
          </div>
        )}
        {nothing && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nada encontrado para “{search.trim()}”.
          </p>
        )}

        {orderItems.length > 0 && (
          <Group heading="Pedidos">
            {orderItems.map((o) => (
              <CommandItem
                key={o.id}
                value={`order-${o.id}`}
                onSelect={() => go(`/pedidos/${o.id}`)}
              >
                <ShoppingCart className="text-muted-foreground" />
                <span className="w-10 font-semibold tabular-nums">#{o.number}</span>
                <span className="min-w-0 flex-1 truncate">
                  {o.customerName}
                  <span className="text-muted-foreground"> · {CHANNEL_LABELS[o.channel]}</span>
                </span>
                <OrderStatusBadge status={o.status} className="hidden sm:inline-flex" />
                <span className="w-24 text-right tabular-nums">{formatMoney(o.total)}</span>
              </CommandItem>
            ))}
          </Group>
        )}

        {productItems.length > 0 && (
          <Group heading="Produtos">
            {productItems.map((p) => (
              <CommandItem
                key={p.id}
                value={`product-${p.id}`}
                onSelect={() => go(`/produtos/${p.id}`)}
              >
                <ProductThumbnail url={p.imageUrl} alt="" className="size-8" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{p.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {p.skus.slice(0, 3).join(' · ')}
                    {p.skus.length > 3 && ` +${p.skus.length - 3}`}
                  </span>
                </span>
                {p.kind === 'kit' && (
                  <span className="text-xs text-muted-foreground">
                    <Package2 className="mr-1 inline size-3.5" aria-hidden />
                    Kit
                  </span>
                )}
              </CommandItem>
            ))}
          </Group>
        )}

        {actions.length > 0 && (
          <Group heading="Atalhos">
            {actions.map((a) => (
              <CommandItem key={a.to} value={`action-${a.to}`} onSelect={() => go(a.to)}>
                <a.icon className="text-primary" />
                {a.label}
              </CommandItem>
            ))}
          </Group>
        )}

        {pages.length > 0 && (
          <Group heading="Ir para">
            {pages.map((p) => (
              <CommandItem key={p.to} value={`page-${p.to}`} onSelect={() => go(p.to)}>
                <p.icon className="text-muted-foreground" />
                {p.label}
                {p.hint && <CommandShortcut>{p.hint}</CommandShortcut>}
              </CommandItem>
            ))}
          </Group>
        )}
      </CommandList>
      <div className="flex items-center gap-3 border-t px-3 py-2 text-[11px] text-muted-foreground">
        <span>
          <Kbd>↑</Kbd> <Kbd>↓</Kbd> navegar
        </span>
        <span>
          <Kbd>Enter</Kbd> abrir
        </span>
        <span>
          <Kbd>Esc</Kbd> fechar
        </span>
        {!searching && (
          <span className="ml-auto">Digite 2 letras para buscar pedidos e produtos</span>
        )}
      </div>
    </Command>
  )
}

function Group({ heading, children }: { heading: string; children: ReactNode }) {
  return <CommandGroup heading={heading}>{children}</CommandGroup>
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-border bg-muted px-1 py-px font-sans font-medium">
      {children}
    </kbd>
  )
}
