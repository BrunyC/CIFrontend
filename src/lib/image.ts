/** Tipos aceitos na escolha do arquivo. */
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
/** Limite do arquivo original (antes de reduzir). */
export const MAX_SOURCE_BYTES = 20 * 1024 * 1024
/** Maior lado da imagem enviada, em pixels. */
export const MAX_SIDE = 1600

export interface PreparedImage {
  blob: Blob
  width: number
  height: number
}

/**
 * Prepara a foto para envio: corrige a rotação do celular, reduz para no
 * máximo 1600 px no maior lado e converte para JPEG. Fundo transparente
 * (PNG) vira branco, o padrão dos marketplaces.
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new Error(`"${file.name}" não é uma imagem JPG, PNG ou WebP.`)
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error(`"${file.name}" tem mais de 20 MB.`)
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error(`Não foi possível ler a imagem "${file.name}".`)
  }

  const { width, height } = fitInside(bitmap.width, bitmap.height, MAX_SIDE)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Seu navegador não conseguiu processar a imagem.')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.88),
  )
  if (!blob) throw new Error(`Não foi possível converter "${file.name}".`)
  return { blob, width, height }
}

/** Reduz proporcionalmente para caber em `max` × `max` (nunca amplia). */
export function fitInside(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export interface UploadForm {
  url: string
  fields: Record<string, string>
}

/**
 * Envia o arquivo direto ao armazenamento com o formulário assinado pelo
 * backend. Usa XMLHttpRequest porque o fetch não informa o progresso do envio.
 */
export function uploadToStorage(
  form: UploadForm,
  blob: Blob,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const body = new FormData()
    for (const [name, value] of Object.entries(form.fields)) body.append(name, value)
    body.append('file', blob) // o arquivo precisa ser o último campo

    const xhr = new XMLHttpRequest()
    xhr.open('POST', form.url)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total)
    }
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error('O armazenamento recusou a imagem.'))
    xhr.onerror = () => reject(new Error('Falha de conexão ao enviar a imagem.'))
    xhr.send(body)
  })
}
