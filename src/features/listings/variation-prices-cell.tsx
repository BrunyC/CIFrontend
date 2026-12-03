import { PaintBucket, Tags } from 'lucide-react'
import { useState } from 'react'
import { MoneyInput } from '@/components/money-input'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { parseMoneyInput } from '@/lib/money'
import { cn } from '@/lib/utils'
import { listingPriceLabel } from './listing-draft'
import type { VariantPrice } from './listings-api'

interface Props {
  variants: VariantPrice[]
  /** Preço mostrado de cada variação (editado ou salvo), por id. */
  value: Record<string, string>
  onChange: (prices: Record<string, string>) => void
  /** Há alteração não salva em alguma variação. */
  edited: boolean
  /** O checklist cobra preço: variações vazias ficam vermelhas. */
  missing: boolean
  label: string
}

/** Célula de preço da grade para rascunhos com variações: um preço por variação. */
export function VariationPricesCell({ variants, value, onChange, edited, missing, label }: Props) {
  const [same, setSame] = useState('')
  const parsed = variants.map((v) => ({ ...v, price: parseMoneyInput(value[v.id] ?? '') ?? null }))
  const empty = parsed.filter((v) => !v.price).length
  const invalid = variants.some((v) => parseMoneyInput(value[v.id] ?? '') === undefined)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={label}
          className={cn(
            'w-full min-w-40 justify-start font-normal',
            edited && 'border-info bg-info/5',
            (invalid || (missing && empty > 0)) &&
              'border-destructive/50 bg-destructive/5 text-muted-foreground',
          )}
        >
          <Tags />
          {empty === variants.length
            ? 'Preencher preços'
            : empty > 0
              ? `${listingPriceLabel({ price: null, variants: parsed })} · faltam ${empty}`
              : listingPriceLabel({ price: null, variants: parsed })}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 space-y-3" align="start">
        <p className="text-sm font-medium">Preço por variação</p>
        <div className="flex gap-2">
          <MoneyInput
            value={same}
            onChange={(e) => setSame(e.target.value)}
            placeholder="Mesmo preço em todas"
            aria-label="Mesmo preço em todas as variações"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={!parseMoneyInput(same)}
            onClick={() => {
              onChange(Object.fromEntries(variants.map((v) => [v.id, same.trim()])))
              setSame('')
            }}
            aria-label="Aplicar em todas"
            title="Aplicar em todas"
          >
            <PaintBucket />
          </Button>
        </div>
        <ul className="max-h-72 space-y-2 overflow-y-auto">
          {variants.map((v) => {
            const text = value[v.id] ?? ''
            const cents = parseMoneyInput(text)
            return (
              <li key={v.id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm" title={v.sku}>
                  {v.label}
                </span>
                <div className="w-32 shrink-0">
                  <MoneyInput
                    value={text}
                    onChange={(e) => onChange({ [v.id]: e.target.value })}
                    aria-label={`Preço de ${v.label}`}
                    aria-invalid={cents === undefined || (missing && !cents) || undefined}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
