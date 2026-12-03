import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { ProductCondition, WarrantyType, WarrantyUnit } from './catalog-api'
import type { ProductFormValues } from './product-form'

interface Props {
  form: UseFormReturn<ProductFormValues>
}

/** Campos pendentes para publicar um anúncio (destacados com borda vermelha). */
interface ListingDetailsProps extends Props {
  conditionInvalid?: boolean
}

interface PackageProps extends Props {
  /** O anúncio exige embalagem: campos vazios ficam com borda vermelha. */
  missing?: boolean
}

const blank = (value: unknown) => !String(value ?? '').trim()

const CONDITIONS: Array<{ value: ProductCondition; label: string }> = [
  { value: 'new', label: 'Novo' },
  { value: 'used', label: 'Usado' },
  { value: 'refurbished', label: 'Recondicionado' },
]

const WARRANTY_TYPES: Array<{ value: WarrantyType; label: string }> = [
  { value: 'none', label: 'Sem garantia' },
  { value: 'seller', label: 'Garantia do vendedor' },
  { value: 'factory', label: 'Garantia de fábrica' },
]

const WARRANTY_UNITS: Array<{ value: WarrantyUnit; label: string }> = [
  { value: 'days', label: 'dias' },
  { value: 'months', label: 'meses' },
  { value: 'years', label: 'anos' },
]

/** Modelo, condição e garantia: exigidos pelos marketplaces no anúncio. */
export function ListingDetailsSection({ form, conditionInvalid }: ListingDetailsProps) {
  const warrantyType = useWatch({ control: form.control, name: 'warrantyType' })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Detalhes para anúncio</CardTitle>
        <CardDescription>Informações exigidas pelo Mercado Livre e pela Shopee.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Controller
            name="model"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="model">Modelo</FieldLabel>
                <Input
                  {...field}
                  id="model"
                  placeholder="Opcional. Ex.: CB-300"
                  aria-invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            name="condition"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="condition">Condição</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="condition"
                    className="w-full"
                    aria-invalid={conditionInvalid || undefined}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONDITIONS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
          <Controller
            name="warrantyType"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="warrantyType">Garantia</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="warrantyType" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {WARRANTY_TYPES.map((w) => (
                      <SelectItem key={w.value} value={w.value}>
                        {w.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
          {warrantyType !== 'none' && (
            <Field data-invalid={!!form.formState.errors.warrantyDuration}>
              <FieldLabel htmlFor="warrantyDuration">Prazo da garantia</FieldLabel>
              <div className="flex gap-2">
                <Controller
                  name="warrantyDuration"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Input
                      {...field}
                      id="warrantyDuration"
                      inputMode="numeric"
                      placeholder="90"
                      className="w-28"
                      aria-invalid={fieldState.invalid}
                    />
                  )}
                />
                <Controller
                  name="warrantyUnit"
                  control={form.control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="flex-1" aria-label="Unidade do prazo">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {WARRANTY_UNITS.map((u) => (
                          <SelectItem key={u.value} value={u.value}>
                            {u.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <FieldError errors={[form.formState.errors.warrantyDuration]} />
            </Field>
          )}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}

const SIDES = [
  { name: 'lengthCm', label: 'Comprimento' },
  { name: 'widthCm', label: 'Largura' },
  { name: 'heightCm', label: 'Altura' },
] as const

/** Peso e medidas da embalagem: usados no cálculo de frete dos canais. */
export function PackageSection({ form, missing }: PackageProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Embalagem e envio</CardTitle>
        <CardDescription>
          Peso e medidas do pacote pronto para envio. Os marketplaces usam esses dados para calcular
          o frete: valores menores que os reais podem gerar cobrança extra.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup className="grid gap-4 sm:grid-cols-4">
          <Controller
            name="weightKg"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="weightKg">Peso</FieldLabel>
                <InputGroup>
                  <InputGroupInput
                    {...field}
                    id="weightKg"
                    inputMode="decimal"
                    placeholder="0,450"
                    aria-invalid={fieldState.invalid || (missing && blank(field.value))}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupText>kg</InputGroupText>
                  </InputGroupAddon>
                </InputGroup>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          {SIDES.map((side) => (
            <Controller
              key={side.name}
              name={side.name}
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={side.name}>{side.label}</FieldLabel>
                  <InputGroup>
                    <InputGroupInput
                      {...field}
                      id={side.name}
                      inputMode="numeric"
                      placeholder="0"
                      aria-invalid={fieldState.invalid || (missing && blank(field.value))}
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText>cm</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          ))}
        </FieldGroup>
        <FieldDescription className="mt-3">
          Preencha os quatro campos ou deixe todos em branco.
        </FieldDescription>
      </CardContent>
    </Card>
  )
}
