import { Plus, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Controller, useFieldArray, useWatch, type UseFormReturn } from 'react-hook-form'
import { MoneyInput } from '@/components/money-input'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { parseMoneyInput } from '@/lib/money'
import {
  describeAttributes,
  generateVariants,
  MAX_ATTRIBUTES,
  type ProductFormValues,
} from './product-form'
import { VariantImagePicker } from './variant-image-picker'

interface Props {
  form: UseFormReturn<ProductFormValues>
}

/** Seção "Variações" de um produto comum (não kit). */
export function VariantsSection({ form }: Props) {
  const hasVariations = useWatch({ control: form.control, name: 'hasVariations' })

  function setMode(withVariations: boolean) {
    if (withVariations === hasVariations) return
    form.setValue('hasVariations', withVariations)
    if (withVariations) {
      if (form.getValues('attributes').length === 0) {
        form.setValue('attributes', [{ name: '', values: '' }])
      }
    } else {
      // Volta a ser produto simples: fica só a primeira variação, sem atributos.
      const [first] = form.getValues('variants')
      form.setValue('variants', [{ ...first, attributes: [], key: '' }])
      form.setValue('attributes', [])
    }
    form.clearErrors(['variants', 'attributes'])
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Variações e preço</CardTitle>
        <CardDescription>
          Cada variação (ex.: Azul / P) tem seu próprio SKU e estoque.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <RadioGroup
          value={hasVariations ? 'com' : 'sem'}
          onValueChange={(v) => setMode(v === 'com')}
          className="grid gap-3 sm:grid-cols-2"
        >
          <ModeOption value="sem" title="Produto simples" description="Um único SKU." />
          <ModeOption value="com" title="Com variações" description="Cor, tamanho, voltagem..." />
        </RadioGroup>

        {hasVariations ? <VariationsEditor form={form} /> : <SingleVariantFields form={form} />}
      </CardContent>
    </Card>
  )
}

function ModeOption({
  value,
  title,
  description,
}: {
  value: string
  title: string
  description: string
}) {
  return (
    <Label
      htmlFor={`mode-${value}`}
      className="flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-4 transition-colors hover:bg-accent has-data-[state=checked]:border-primary has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-primary"
    >
      <RadioGroupItem value={value} id={`mode-${value}`} className="mt-0.5" />
      <span className="space-y-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-sm font-normal text-muted-foreground">{description}</span>
      </span>
    </Label>
  )
}

/** SKU, código de barras, custo e preço da variação única. Também usado nos kits. */
export function SingleVariantFields({ form, showCost = true }: Props & { showCost?: boolean }) {
  return (
    <FieldGroup className="grid gap-4 sm:grid-cols-2">
      <Controller
        name="variants.0.sku"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="sku">SKU</FieldLabel>
            <Input
              {...field}
              id="sku"
              className="font-mono uppercase"
              placeholder="CANECA-BRANCA-300ML"
              aria-invalid={fieldState.invalid}
            />
            {!fieldState.invalid && (
              <FieldDescription>Use o mesmo SKU dos seus anúncios.</FieldDescription>
            )}
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
      <Controller
        name="variants.0.barcode"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="barcode">Código de barras (EAN)</FieldLabel>
            <Input
              {...field}
              id="barcode"
              inputMode="numeric"
              placeholder="Opcional"
              aria-invalid={fieldState.invalid}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
      {showCost && (
        <Controller
          name="variants.0.costPrice"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="costPrice">Custo</FieldLabel>
              <MoneyInput {...field} id="costPrice" aria-invalid={fieldState.invalid} />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
      )}
      <Controller
        name="variants.0.price"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="price">Preço de venda</FieldLabel>
            <MoneyInput {...field} id="price" aria-invalid={fieldState.invalid} />
            {!fieldState.invalid && (
              <FieldDescription>Preço de referência. Cada canal pode ter o seu.</FieldDescription>
            )}
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
    </FieldGroup>
  )
}

function VariationsEditor({ form }: Props) {
  const attributes = useFieldArray({ control: form.control, name: 'attributes' })
  const variants = useFieldArray({ control: form.control, name: 'variants', keyName: 'fieldId' })
  const attributesError = form.formState.errors.attributes
  const variantsError = form.formState.errors.variants
  const listError = variantsError?.root?.message ?? variantsError?.message

  function generate() {
    const result = generateVariants(
      form.getValues('name'),
      form.getValues('attributes'),
      form.getValues('variants'),
    )
    if (!result.ok) {
      form.setError('variants', { message: result.message })
      return
    }
    variants.replace(result.variants)
    form.clearErrors('variants')
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="hidden gap-3 text-sm font-medium sm:grid sm:grid-cols-[minmax(0,12rem)_1fr_auto]">
          <span>Atributo</span>
          <span>Valores (separados por vírgula)</span>
          <span className="w-8" />
        </div>
        {attributes.fields.map((item, index) => (
          <div
            key={item.id}
            className="grid gap-3 sm:grid-cols-[minmax(0,12rem)_1fr_auto] sm:items-start"
          >
            <Controller
              name={`attributes.${index}.name`}
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <Input
                    {...field}
                    placeholder={['Cor', 'Tamanho', 'Voltagem'][index] ?? 'Atributo'}
                    aria-label="Nome do atributo"
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Controller
              name={`attributes.${index}.values`}
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <Input
                    {...field}
                    placeholder={
                      ['Azul, Preto, Branco', 'P, M, G', '110V, 220V'][index] ?? 'Valores'
                    }
                    aria-label="Valores do atributo"
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => attributes.remove(index)}
              disabled={attributes.fields.length === 1}
              aria-label="Remover atributo"
            >
              <Trash2 />
            </Button>
          </div>
        ))}
        {attributesError?.root?.message || attributesError?.message ? (
          <p className="text-sm text-destructive">
            {attributesError.root?.message ?? attributesError.message}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => attributes.append({ name: '', values: '' })}
            disabled={attributes.fields.length >= MAX_ATTRIBUTES}
          >
            <Plus />
            Adicionar atributo
          </Button>
          <Button type="button" size="sm" onClick={generate}>
            <Sparkles />
            Gerar variações
          </Button>
        </div>
      </div>

      {listError && <p className="text-sm text-destructive">{listError}</p>}

      {variants.fields.length > 0 && variants.fields[0].attributes.length > 0 && (
        <>
          <ApplyToAll form={form} />
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Variação</TableHead>
                  <TableHead>Fotos</TableHead>
                  <TableHead className="min-w-48">SKU</TableHead>
                  <TableHead className="min-w-36">Código de barras</TableHead>
                  <TableHead className="min-w-32">Custo</TableHead>
                  <TableHead className="min-w-32">Preço</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {variants.fields.map((item, index) => (
                  <TableRow key={item.fieldId} className="align-top">
                    <TableCell className="pt-4 font-medium whitespace-nowrap">
                      {describeAttributes(item.attributes)}
                    </TableCell>
                    <TableCell>
                      <VariantImagePicker
                        form={form}
                        index={index}
                        label={describeAttributes(item.attributes)}
                      />
                    </TableCell>
                    {(['sku', 'barcode', 'costPrice', 'price'] as const).map((name) => (
                      <TableCell key={name}>
                        <Controller
                          name={`variants.${index}.${name}`}
                          control={form.control}
                          render={({ field, fieldState }) => (
                            <Field data-invalid={fieldState.invalid}>
                              {name === 'costPrice' || name === 'price' ? (
                                <MoneyInput
                                  {...field}
                                  aria-label={name === 'price' ? 'Preço' : 'Custo'}
                                  aria-invalid={fieldState.invalid}
                                />
                              ) : (
                                <Input
                                  {...field}
                                  className={name === 'sku' ? 'font-mono uppercase' : undefined}
                                  inputMode={name === 'barcode' ? 'numeric' : undefined}
                                  placeholder={name === 'barcode' ? 'Opcional' : undefined}
                                  aria-label={name === 'sku' ? 'SKU' : 'Código de barras'}
                                  aria-invalid={fieldState.invalid}
                                />
                              )}
                              <FieldError errors={[fieldState.error]} />
                            </Field>
                          )}
                        />
                      </TableCell>
                    ))}
                    <TableCell>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => variants.remove(index)}
                        disabled={variants.fields.length === 1}
                        aria-label={`Remover variação ${describeAttributes(item.attributes)}`}
                      >
                        <Trash2 />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-sm text-muted-foreground">
            {variants.fields.length} {variants.fields.length === 1 ? 'variação' : 'variações'}.
            Variações removidas de um produto já salvo são arquivadas, não apagadas.
          </p>
        </>
      )}
    </div>
  )
}

/** Preenche custo e/ou preço de todas as variações de uma vez. */
function ApplyToAll({ form }: Props) {
  const [cost, setCost] = useState('')
  const [price, setPrice] = useState('')
  const costValid = parseMoneyInput(cost) !== undefined
  const priceValid = parseMoneyInput(price) !== undefined

  function apply() {
    const count = form.getValues('variants').length
    for (let i = 0; i < count; i++) {
      if (cost.trim())
        form.setValue(`variants.${i}.costPrice`, cost.trim(), { shouldValidate: true })
      if (price.trim()) form.setValue(`variants.${i}.price`, price.trim(), { shouldValidate: true })
    }
    setCost('')
    setPrice('')
  }

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-lg bg-muted/50 p-3">
      <Field className="w-36">
        <FieldLabel htmlFor="apply-cost">Custo para todas</FieldLabel>
        <MoneyInput
          id="apply-cost"
          value={cost}
          onChange={(e) => setCost(e.target.value)}
          aria-invalid={!costValid}
        />
      </Field>
      <Field className="w-36">
        <FieldLabel htmlFor="apply-price">Preço para todas</FieldLabel>
        <MoneyInput
          id="apply-price"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          aria-invalid={!priceValid}
        />
      </Field>
      <Button
        type="button"
        variant="outline"
        onClick={apply}
        disabled={(!cost.trim() && !price.trim()) || !costValid || !priceValid}
      >
        Aplicar
      </Button>
    </div>
  )
}
