import { Layers, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { formatMoney } from '@/lib/money'
import type { SellableVariant } from './orders-api'
import { useSellableProducts } from './use-orders'

/** Busca de produtos e kits ativos do catálogo (por nome ou SKU). */
export function ProductPicker({
  onSelect,
  disabled,
  children,
  variant = 'outline',
  size = 'default',
  align = 'start',
}: {
  onSelect: (option: SellableVariant) => void
  disabled?: boolean
  /** Conteúdo do botão que abre a busca. */
  children: React.ReactNode
  variant?: React.ComponentProps<typeof Button>['variant']
  size?: React.ComponentProps<typeof Button>['size']
  align?: 'start' | 'end'
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search.trim())
  const options = useSellableProducts(debounced, open)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant={variant} size={size} disabled={disabled}>
          {children}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(30rem,calc(100vw-2rem))] p-0" align={align}>
        {/* A busca é feita no servidor: desliga o filtro local do cmdk. */}
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Buscar por nome ou SKU"
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {options.isFetching && !options.data ? (
              <div className="flex justify-center py-6">
                <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <CommandEmpty>
                {options.isError ? 'Não foi possível buscar.' : 'Nenhum produto encontrado.'}
              </CommandEmpty>
            )}
            {options.data && options.data.length > 0 && (
              <CommandGroup heading="Produtos e kits ativos">
                {options.data.map((option) => (
                  <CommandItem
                    key={option.variantId}
                    value={option.variantId}
                    onSelect={() => {
                      onSelect(option)
                      setOpen(false)
                      setSearch('')
                    }}
                    className="items-start gap-3"
                  >
                    <ProductThumbnail url={option.imageUrl} alt="" className="size-9" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-center gap-1.5">
                        {option.kind === 'kit' && (
                          <Layers className="size-3.5 shrink-0 text-muted-foreground" />
                        )}
                        <span className="truncate">
                          {option.productName}
                          {option.attributes.length > 0 && (
                            <span className="text-muted-foreground">
                              {' '}
                              · {option.attributes.map((a) => a.value).join(' / ')}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">{option.sku}</span>
                    </span>
                    <span className="shrink-0 text-sm tabular-nums">
                      {formatMoney(option.price)}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
