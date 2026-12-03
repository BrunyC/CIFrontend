import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { isClosedList, suggestionsId } from './attribute-grid'
import { splitNumberUnit } from './listing-draft'
import type { CategoryAttribute, ListingAttributeValue } from './listings-api'

/** Item da lista que apaga o valor (o Select do Radix não aceita valor vazio). */
const CLEAR = '__limpar__'

interface Props {
  attribute: CategoryAttribute
  value: ListingAttributeValue | undefined
  onChange: (value: ListingAttributeValue) => void
  /** Obrigatório e vazio: destaca a célula. */
  missing?: boolean
  /** Linha alterada e ainda não salva. */
  edited?: boolean
  /** Rótulo para leitores de tela (ex.: "Marca de Fone XYZ"). */
  label: string
}

/**
 * Célula compacta da grade de atributos: lista fechada, número com unidade
 * ou texto (com as sugestões do ML quando houver).
 */
export function AttributeGridCell({ attribute, value, onChange, missing, edited, label }: Props) {
  const set = (valueId: string | null, valueName: string | null) =>
    onChange({ id: attribute.id, valueId, valueName })
  const highlight = cn(
    missing && 'border-destructive/50 bg-destructive/5',
    edited && 'border-info bg-info/5',
  )

  if (isClosedList(attribute)) {
    return (
      <Select
        value={value?.valueId ?? ''}
        onValueChange={(v) => (v === CLEAR ? set(null, null) : set(v, null))}
      >
        <SelectTrigger className={cn('w-full min-w-36', highlight)} aria-label={label}>
          <SelectValue placeholder="Selecione" />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {value?.valueId && (
            <SelectItem value={CLEAR} className="text-muted-foreground">
              Limpar
            </SelectItem>
          )}
          {attribute.values.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }

  if (attribute.valueType === 'number_unit') {
    const defaultUnit = attribute.defaultUnit ?? attribute.allowedUnits[0] ?? ''
    const { number, unit } = splitNumberUnit(value?.valueName ?? null, defaultUnit)
    const update = (n: string, u: string) => set(null, n.trim() ? `${n.trim()} ${u}` : null)
    return (
      <div className="flex min-w-36 gap-1">
        <Input
          value={number}
          onChange={(e) => update(e.target.value, unit)}
          inputMode="decimal"
          className={cn('min-w-0 flex-1', highlight)}
          aria-label={label}
        />
        {attribute.allowedUnits.length > 0 && (
          <Select value={unit} onValueChange={(u) => update(number, u)}>
            <SelectTrigger className="w-20" aria-label={`Unidade de ${label}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {attribute.allowedUnits.map((u) => (
                <SelectItem key={u} value={u}>
                  {u}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    )
  }

  return (
    <Input
      value={value?.valueName ?? ''}
      onChange={(e) => set(null, e.target.value)}
      inputMode={attribute.valueType === 'number' ? 'decimal' : undefined}
      maxLength={attribute.maxLength ?? undefined}
      list={attribute.values.length > 0 ? suggestionsId(attribute) : undefined}
      className={cn('min-w-36', highlight)}
      aria-label={label}
    />
  )
}
