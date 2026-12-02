import { LoaderCircle, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Controller, useFieldArray, useWatch, type UseFormReturn } from 'react-hook-form'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Field, FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { formatMoney } from '@/lib/money'
import type { VariantOption } from './catalog-api'
import { describeAttributes, kitCost, MAX_COMPONENTS, type ProductFormValues } from './product-form'
import { useVariantOptions } from './use-catalog'

interface Props {
  form: UseFormReturn<ProductFormValues>
}

/** Seção "Itens do kit": quais produtos e quantas unidades de cada. */
export function KitComponentsSection({ form }: Props) {
  const components = useFieldArray({
    control: form.control,
    name: 'components',
    keyName: 'fieldId',
  })
  const watched = useWatch({ control: form.control, name: 'components' })
  const cost = kitCost(watched)
  const error = form.formState.errors.components
  const errorMessage = error?.root?.message ?? error?.message

  function add(option: VariantOption) {
    const index = form.getValues('components').findIndex((c) => c.variantId === option.variantId)
    if (index >= 0) {
      // Já está no kit: soma uma unidade.
      const current = form.getValues(`components.${index}.quantity`)
      form.setValue(`components.${index}.quantity`, Math.min(999, (current || 0) + 1), {
        shouldValidate: true,
      })
      return
    }
    components.append({
      variantId: option.variantId,
      quantity: 1,
      productName: option.productName,
      sku: option.sku,
      attributes: option.attributes,
      costPrice: option.costPrice,
      imageUrl: option.imageUrl,
    })
    form.clearErrors('components')
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Itens do kit</CardTitle>
        <CardDescription>
          O estoque do kit é calculado pelos itens, e cada venda do kit baixa o estoque deles.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {components.fields.length > 0 && (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead className="w-28">Quantidade</TableHead>
                  <TableHead className="text-right">Custo</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {components.fields.map((item, index) => (
                  <TableRow key={item.fieldId} className="align-top">
                    <TableCell className="pt-3">
                      <div className="flex items-start gap-3">
                        <ProductThumbnail
                          url={item.imageUrl}
                          alt={item.productName}
                          className="size-9"
                        />
                        <div className="min-w-0">
                          <p className="font-medium">
                            {item.productName}
                            {item.attributes.length > 0 && (
                              <span className="font-normal text-muted-foreground">
                                {' '}
                                · {describeAttributes(item.attributes)}
                              </span>
                            )}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">{item.sku}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Controller
                        name={`components.${index}.quantity`}
                        control={form.control}
                        render={({ field, fieldState }) => (
                          <Field data-invalid={fieldState.invalid}>
                            <Input
                              type="number"
                              min={1}
                              max={999}
                              step={1}
                              name={field.name}
                              ref={field.ref}
                              onBlur={field.onBlur}
                              value={Number.isNaN(field.value) ? '' : field.value}
                              onChange={(e) => field.onChange(e.target.valueAsNumber)}
                              aria-label={`Quantidade de ${item.sku}`}
                              aria-invalid={fieldState.invalid}
                            />
                            <FieldError errors={[fieldState.error]} />
                          </Field>
                        )}
                      />
                    </TableCell>
                    <TableCell className="pt-3 text-right whitespace-nowrap">
                      {item.costPrice == null
                        ? '—'
                        : formatMoney(item.costPrice * (watched[index]?.quantity || 0))}
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => components.remove(index)}
                        aria-label={`Remover ${item.sku} do kit`}
                      >
                        <Trash2 />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {errorMessage && <p className="text-sm text-destructive">{errorMessage}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <ComponentPicker onSelect={add} disabled={components.fields.length >= MAX_COMPONENTS} />
          {components.fields.length > 0 && (
            <p className="text-sm">
              Custo do kit:{' '}
              <span className="font-medium">
                {cost == null ? 'informe o custo de todos os itens' : formatMoney(cost)}
              </span>
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function ComponentPicker({
  onSelect,
  disabled,
}: {
  onSelect: (option: VariantOption) => void
  disabled: boolean
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search.trim())
  const options = useVariantOptions(debounced, open)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" disabled={disabled}>
          <Plus />
          Adicionar produto
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(28rem,calc(100vw-2rem))] p-0" align="start">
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
              <CommandGroup heading="Produtos (kits não entram em outros kits)">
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
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span>
                        {option.productName}
                        {option.attributes.length > 0 && (
                          <span className="text-muted-foreground">
                            {' '}
                            · {describeAttributes(option.attributes)}
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {option.sku}
                        {option.costPrice != null && ` · custo ${formatMoney(option.costPrice)}`}
                      </span>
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
