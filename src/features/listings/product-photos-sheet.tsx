import { ImagePlus, LoaderCircle } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { catalogApi, type ImageView } from '@/features/catalog/catalog-api'
import { MAX_IMAGES } from '@/features/catalog/product-form'
import { ApiError } from '@/lib/api'
import { ACCEPTED_IMAGE_TYPES, prepareImage, uploadToStorage } from '@/lib/image'
import { cn } from '@/lib/utils'

interface Props {
  /** Produto do rascunho; null fecha o painel. */
  product: { id: string; name: string } | null
  onClose: (changed: boolean) => void
}

/**
 * Painel lateral para enviar fotos ao produto sem sair da grade. Cada foto é
 * gravada no produto assim que termina de enviar (não depende do "Salvar").
 */
export function ProductPhotosSheet({ product, onClose }: Props) {
  return (
    <Sheet open={!!product} onOpenChange={(open) => !open && onClose(false)}>
      <SheetContent className="sm:max-w-lg">
        {product && <PhotosPanel key={product.id} product={product} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  )
}

function PhotosPanel({
  product,
  onClose,
}: {
  product: { id: string; name: string }
  onClose: (changed: boolean) => void
}) {
  const [images, setImages] = useState<ImageView[] | null>(null)
  const [uploading, setUploading] = useState(0)
  const [dragging, setDragging] = useState(false)
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const changed = images !== null

  async function addFiles(files: File[]) {
    if (files.length === 0) return
    setUploading((n) => n + files.length)
    // Um envio por vez: mantém a ordem escolhida.
    for (const file of files) {
      try {
        const prepared = await prepareImage(file)
        const ticket = await catalogApi.createUpload(prepared.blob.type)
        await uploadToStorage(ticket.upload, prepared.blob)
        const updated = await catalogApi.addImages(product.id, [
          { key: ticket.key, width: prepared.width, height: prepared.height },
        ])
        setImages(updated.images)
      } catch (err) {
        toast.error(
          err instanceof ApiError || err instanceof Error
            ? err.message
            : `Não foi possível enviar "${file.name}".`,
        )
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>Fotos do produto</SheetTitle>
        <SheetDescription>
          {product.name}. As fotos vão para a galeria do produto (até {MAX_IMAGES}) e valem para
          todos os anúncios dele. Para reordenar ou remover, use o cadastro do produto.
        </SheetDescription>
      </SheetHeader>

      <div className="space-y-4 px-4">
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
            'flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center text-sm transition-colors',
            dragging ? 'border-primary bg-primary/5' : 'hover:bg-accent',
          )}
        >
          {uploading > 0 ? (
            <LoaderCircle className="size-7 animate-spin text-muted-foreground" />
          ) : (
            <ImagePlus className="size-7 text-muted-foreground" />
          )}
          <span className="font-medium">
            {uploading > 0
              ? `Enviando ${uploading === 1 ? '1 foto' : `${uploading} fotos`}...`
              : 'Arraste as fotos aqui ou clique para escolher'}
          </span>
          <span className="text-muted-foreground">JPG, PNG ou WebP</span>
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          multiple
          accept={ACCEPTED_IMAGE_TYPES.join(',')}
          className="sr-only"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])]
            if (inputRef.current) inputRef.current.value = ''
            void addFiles(files)
          }}
        />

        {images && images.length > 0 && (
          <ul className="grid grid-cols-4 gap-2">
            {images.map((image, index) => (
              <li
                key={image.key}
                className={cn(
                  'aspect-square overflow-hidden rounded-md border bg-muted',
                  index === 0 && 'ring-2 ring-primary ring-offset-1 ring-offset-background',
                )}
              >
                <img src={image.url} alt={`Foto ${index + 1}`} className="size-full object-cover" />
              </li>
            ))}
          </ul>
        )}
      </div>

      <SheetFooter>
        <Button disabled={uploading > 0} onClick={() => onClose(changed)}>
          Concluir
        </Button>
      </SheetFooter>
    </>
  )
}
