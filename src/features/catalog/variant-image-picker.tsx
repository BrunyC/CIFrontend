import { Check, ImageIcon } from 'lucide-react'
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import type { ProductFormValues } from './product-form'

interface Props {
  form: UseFormReturn<ProductFormValues>
  index: number
  label: string
}

/**
 * Escolhe quais fotos da galeria mostram esta variação (ex.: as fotos da
 * camiseta azul). Sem escolha, a variação usa a foto principal do produto.
 */
export function VariantImagePicker({ form, index, label }: Props) {
  const gallery = useWatch({ control: form.control, name: 'images' })
  const urlByKey = new Map(gallery.map((i) => [i.key, i.url]))

  return (
    <Controller
      name={`variants.${index}.imageKeys`}
      control={form.control}
      render={({ field }) => {
        const selected: string[] = field.value
        const toggle = (key: string) =>
          field.onChange(
            selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key],
          )
        return (
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="h-auto gap-2 px-1.5 py-1"
                aria-label={`Fotos da variação ${label}`}
              >
                <ProductThumbnail
                  url={urlByKey.get(selected[0] ?? '')}
                  alt=""
                  className="size-8"
                />
                <span className="pr-1 text-xs text-muted-foreground tabular-nums">
                  {selected.length}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-72" align="start">
              <p className="mb-2 text-sm font-medium">Fotos de {label}</p>
              {gallery.length === 0 ? (
                <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                  <ImageIcon className="size-4" />
                  Adicione fotos na seção "Fotos" primeiro.
                </p>
              ) : (
                <>
                  <ul className="grid grid-cols-4 gap-2">
                    {gallery.map((image, i) => {
                      const position = selected.indexOf(image.key)
                      return (
                        <li key={image.key}>
                          <button
                            type="button"
                            onClick={() => toggle(image.key)}
                            aria-pressed={position >= 0}
                            aria-label={`Foto ${i + 1}`}
                            className={cn(
                              'relative block aspect-square w-full overflow-hidden rounded-md border-2',
                              position >= 0 ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100',
                            )}
                          >
                            <img src={image.url} alt="" className="size-full object-cover" />
                            {position >= 0 && (
                              <span className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                <Check className="size-3" />
                              </span>
                            )}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Sem fotos marcadas, a variação usa a foto principal do produto.
                  </p>
                </>
              )}
            </PopoverContent>
          </Popover>
        )
      }}
    />
  )
}
