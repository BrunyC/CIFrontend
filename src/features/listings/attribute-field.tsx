import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { splitNumberUnit } from './listing-draft'
import type { CategoryAttribute, ListingAttributeValue } from './listings-api'

interface Props {
  attribute: CategoryAttribute
  value: ListingAttributeValue | undefined
  onChange: (value: ListingAttributeValue) => void
  /** Pendente para publicar: borda vermelha no campo. */
  invalid?: boolean
}

/**
 * Campo de um atributo do Mercado Livre. O formato depende do tipo:
 * lista fechada (select), texto com sugestões, número ou número com unidade.
 */
export function AttributeField({ attribute, value, onChange, invalid }: Props) {
  const ariaInvalid = invalid || undefined
  const id = `attr-${attribute.id}`
  const set = (valueId: string | null, valueName: string | null) =>
    onChange({ id: attribute.id, valueId, valueName })
  const closedList =
    attribute.values.length > 0 &&
    (attribute.valueType === 'list' || attribute.valueType === 'boolean')

  return (
    <Field>
      <FieldLabel htmlFor={id}>
        {attribute.name}
        {attribute.required && <span className="text-destructive">*</span>}
      </FieldLabel>

      {closedList ? (
        <div className="flex gap-1">
          <Select value={value?.valueId ?? ''} onValueChange={(v) => set(v, null)}>
            <SelectTrigger id={id} className="w-full" aria-invalid={ariaInvalid}>
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {attribute.values.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {value?.valueId && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => set(null, null)}
              aria-label={`Limpar ${attribute.name}`}
            >
              <X />
            </Button>
          )}
        </div>
      ) : attribute.valueType === 'number_unit' ? (
        <NumberUnitInput
          id={id}
          attribute={attribute}
          value={value}
          onChange={set}
          invalid={ariaInvalid}
        />
      ) : (
        <>
          <Input
            id={id}
            value={value?.valueName ?? ''}
            onChange={(e) => set(null, e.target.value)}
            inputMode={attribute.valueType === 'number' ? 'decimal' : undefined}
            maxLength={attribute.maxLength ?? undefined}
            aria-invalid={ariaInvalid}
            list={attribute.values.length > 0 ? `${id}-options` : undefined}
            placeholder={attribute.values.length > 0 ? 'Digite ou escolha uma sugestão' : undefined}
          />
          {attribute.values.length > 0 && (
            <datalist id={`${id}-options`}>
              {attribute.values.slice(0, 300).map((option) => (
                <option key={option.id} value={option.name} />
              ))}
            </datalist>
          )}
        </>
      )}

      {attribute.hint && <FieldDescription>{attribute.hint}</FieldDescription>}
    </Field>
  )
}

function NumberUnitInput({
  id,
  attribute,
  value,
  onChange,
  invalid,
}: {
  id: string
  attribute: CategoryAttribute
  value: ListingAttributeValue | undefined
  onChange: (valueId: string | null, valueName: string | null) => void
  invalid?: boolean
}) {
  const defaultUnit = attribute.defaultUnit ?? attribute.allowedUnits[0] ?? ''
  const { number, unit } = splitNumberUnit(value?.valueName ?? null, defaultUnit)
  const update = (n: string, u: string) => onChange(null, n.trim() ? `${n.trim()} ${u}` : null)

  return (
    <div className="flex gap-2">
      <Input
        id={id}
        value={number}
        onChange={(e) => update(e.target.value, unit)}
        inputMode="decimal"
        className="flex-1"
        aria-invalid={invalid}
      />
      {attribute.allowedUnits.length > 0 && (
        <Select value={unit} onValueChange={(u) => update(number, u)}>
          <SelectTrigger className="w-24" aria-label={`Unidade de ${attribute.name}`}>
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
