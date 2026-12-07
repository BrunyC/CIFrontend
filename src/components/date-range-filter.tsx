import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/**
 * Intervalo de datas ("De" e "Até", inclusive) para filtros de coluna.
 * Datas no formato AAAA-MM-DD; vazio = sem limite.
 */
export function DateRangeFilter({
  from,
  to,
  onChange,
}: {
  from: string | null
  to: string | null
  onChange: (from: string | null, to: string | null) => void
}) {
  const [start, setStart] = useState(from ?? '')
  const [end, setEnd] = useState(to ?? '')
  const invalid = !!start && !!end && start > end

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[2.5rem_1fr] items-center gap-2">
        <Label htmlFor="date-from" className="text-xs">
          De
        </Label>
        <Input
          id="date-from"
          type="date"
          value={start}
          max={end || undefined}
          onChange={(e) => setStart(e.target.value)}
          className="h-8"
        />
        <Label htmlFor="date-to" className="text-xs">
          Até
        </Label>
        <Input
          id="date-to"
          type="date"
          value={end}
          min={start || undefined}
          onChange={(e) => setEnd(e.target.value)}
          className="h-8"
        />
      </div>
      {invalid && <p className="text-xs text-destructive">A data final é antes da inicial.</p>}
      <div className="flex justify-end gap-2">
        {(from || to) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setStart('')
              setEnd('')
              onChange(null, null)
            }}
          >
            Limpar
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          disabled={invalid}
          onClick={() => onChange(start || null, end || null)}
        >
          Aplicar
        </Button>
      </div>
    </div>
  )
}
