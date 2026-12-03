import { PaintBucket } from 'lucide-react'
import { useState } from 'react'
import { MoneyInput } from '@/components/money-input'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { parseMoneyInput } from '@/lib/money'
import type { VariantPrice } from './listings-api'

interface Props {
  variants: VariantPrice[]
  /** Preço digitado de cada variação, por id. */
  value: Record<string, string>
  onChange: (value: Record<string, string>) => void
  /** O checklist salvo cobra preço: variações vazias ficam com borda vermelha. */
  pending?: boolean
}

/**
 * Preço de cada variação no Mercado Livre. No modelo atual do ML (User
 * Products) cada variação é publicada como um anúncio da mesma família, com
 * preço próprio.
 */
export function VariationPricesField({ variants, value, onChange, pending }: Props) {
  const [same, setSame] = useState('')
  const sameCents = parseMoneyInput(same)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <label htmlFor="same-price" className="text-sm font-medium">
            Mesmo preço em todas
          </label>
          <MoneyInput
            id="same-price"
            value={same}
            onChange={(e) => setSame(e.target.value)}
            className="w-40"
            aria-invalid={sameCents === undefined || undefined}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={!sameCents}
          onClick={() => {
            onChange(Object.fromEntries(variants.map((v) => [v.id, same.trim()])))
            setSame('')
          }}
        >
          <PaintBucket />
          Aplicar
        </Button>
      </div>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Variação</TableHead>
              <TableHead className="hidden sm:table-cell">SKU</TableHead>
              <TableHead className="w-44 pr-4">Preço no Mercado Livre</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {variants.map((v) => {
              const text = value[v.id] ?? ''
              const cents = parseMoneyInput(text)
              const invalid = cents === undefined || (pending && !cents)
              return (
                <TableRow key={v.id}>
                  <TableCell className="pl-4 font-medium">{v.label}</TableCell>
                  <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
                    {v.sku}
                  </TableCell>
                  <TableCell className="pr-4">
                    <MoneyInput
                      value={text}
                      onChange={(e) => onChange({ ...value, [v.id]: e.target.value })}
                      aria-label={`Preço de ${v.label}`}
                      aria-invalid={invalid || undefined}
                    />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
