import { ChevronLeft, ChevronRight, ImagePlus, LoaderCircle, Star, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useFieldArray, type UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ApiError } from '@/lib/api'
import { ACCEPTED_IMAGE_TYPES, prepareImage, uploadToStorage } from '@/lib/image'
import { cn } from '@/lib/utils'
import { catalogApi } from './catalog-api'
import { MAX_IMAGES, type ProductFormValues } from './product-form'

interface Props {
  form: UseFormReturn<ProductFormValues>
  /** Avisa quantos envios estão em andamento (o formulário não salva enquanto houver). */
  onUploadingChange: (count: number) => void
  /** O anúncio exige foto: sem nenhuma, o espaço de envio fica com borda vermelha. */
  missing?: boolean
}

interface PendingUpload {
  id: string
  name: string
  progress: number
}

/** Seção "Fotos": galeria do produto. A primeira foto é a principal. */
export function ImageGallerySection({ form, onUploadingChange, missing }: Props) {
  const images = useFieldArray({ control: form.control, name: 'images', keyName: 'fieldId' })
  const [pending, setPending] = useState<PendingUpload[]>([])
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const free = MAX_IMAGES - images.fields.length - pending.length
  const highlight = missing && images.fields.length === 0 && pending.length === 0

  useEffect(() => {
    onUploadingChange(pending.length)
  }, [pending.length, onUploadingChange])

  async function addFiles(files: File[]) {
    if (files.length === 0) return
    if (free <= 0) {
      toast.error(`O produto pode ter no máximo ${MAX_IMAGES} fotos.`)
      return
    }
    if (files.length > free) {
      toast.warning(`Só cabem mais ${free} fotos: as demais foram ignoradas.`)
    }
    const batch = files.slice(0, free).map((file) => ({
      file,
      id: crypto.randomUUID(),
    }))
    setPending((p) => [
      ...p,
      ...batch.map(({ id, file }) => ({ id, name: file.name, progress: 0 })),
    ])

    // Um envio por vez: mantém a ordem escolhida e não sobrecarrega a conexão.
    for (const { id, file } of batch) {
      try {
        const prepared = await prepareImage(file)
        const ticket = await catalogApi.createUpload(prepared.blob.type)
        await uploadToStorage(ticket.upload, prepared.blob, (fraction) =>
          setPending((p) => p.map((u) => (u.id === id ? { ...u, progress: fraction } : u))),
        )
        images.append({
          key: ticket.key,
          url: ticket.url,
          width: prepared.width,
          height: prepared.height,
        })
      } catch (err) {
        toast.error(
          err instanceof ApiError || err instanceof Error
            ? err.message
            : `Não foi possível enviar "${file.name}".`,
        )
      } finally {
        setPending((p) => p.filter((u) => u.id !== id))
      }
    }
  }

  function remove(index: number) {
    const key = form.getValues(`images.${index}.key`)
    images.remove(index)
    // A foto também sai das variações que a usavam.
    form.getValues('variants').forEach((v, i) => {
      if (v.imageKeys.includes(key)) {
        form.setValue(
          `variants.${i}.imageKeys`,
          v.imageKeys.filter((k) => k !== key),
        )
      }
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Fotos</CardTitle>
        <CardDescription>
          Até {MAX_IMAGES} fotos. A primeira é a principal e aparece nas listas e nos anúncios.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {images.fields.map((image, index) => (
            <li
              key={image.fieldId}
              className={cn(
                'group relative aspect-square overflow-hidden rounded-lg border bg-muted',
                index === 0 && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
              )}
            >
              <img src={image.url} alt={`Foto ${index + 1}`} className="size-full object-cover" />
              {index === 0 && (
                <Badge className="absolute top-1.5 left-1.5 shadow-sm">
                  <Star />
                  Principal
                </Badge>
              )}
              {/* Ações: sempre visíveis no celular, no hover no computador. */}
              <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-background/90 p-1 backdrop-blur transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => images.move(index, index - 1)}
                  disabled={index === 0}
                  aria-label="Mover para a esquerda"
                >
                  <ChevronLeft />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => images.move(index, 0)}
                  disabled={index === 0}
                  aria-label="Tornar foto principal"
                  title="Tornar principal"
                >
                  <Star />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => images.move(index, index + 1)}
                  disabled={index === images.fields.length - 1}
                  aria-label="Mover para a direita"
                >
                  <ChevronRight />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => remove(index)}
                  aria-label="Remover foto"
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}

          {pending.map((upload) => (
            <li
              key={upload.id}
              className="flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-2 text-center"
            >
              <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
              <span className="w-full truncate text-xs text-muted-foreground">{upload.name}</span>
              <span className="h-1 w-full overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full bg-primary transition-[width]"
                  style={{ width: `${Math.round(upload.progress * 100)}%` }}
                />
              </span>
            </li>
          ))}

          {free > 0 && (
            <li>
              <label
                htmlFor={inputId}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragging(true)
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragging(false)
                  void addFiles([...e.dataTransfer.files])
                }}
                className={cn(
                  'flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-2 text-center text-sm text-muted-foreground transition-colors hover:border-info/60 hover:text-foreground',
                  highlight && 'border-destructive/60 bg-destructive/5',
                  dragging && 'border-primary bg-primary/5',
                )}
              >
                <ImagePlus className="size-6" aria-hidden />
                <span>Adicionar fotos</span>
              </label>
              <input
                ref={inputRef}
                id={inputId}
                type="file"
                accept={ACCEPTED_IMAGE_TYPES.join(',')}
                multiple
                className="sr-only"
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])]
                  if (inputRef.current) inputRef.current.value = ''
                  void addFiles(files)
                }}
              />
            </li>
          )}
        </ul>
        <p className="text-sm text-muted-foreground">
          JPG, PNG ou WebP. As fotos são reduzidas para até 1600 px antes do envio. Prefira fundo
          branco e o produto ocupando a maior parte da imagem.
        </p>
      </CardContent>
    </Card>
  )
}
