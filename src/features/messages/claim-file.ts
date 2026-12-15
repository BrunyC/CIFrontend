import { fileToBase64 } from '@/features/fiscal/certificate'
import { prepareImage } from '@/lib/image'
import { CLAIM_FILE_MAX_BYTES } from './claims'

export interface PreparedClaimFile {
  filename: string
  contentType: string
  base64: string
}

/**
 * Prepara o anexo da reclamação: fotos são reduzidas e viram JPEG; PDF vai
 * como está. O ML aceita JPG, PNG e PDF.
 */
export async function prepareClaimFile(file: File): Promise<PreparedClaimFile> {
  if (file.type === 'application/pdf') {
    if (file.size > CLAIM_FILE_MAX_BYTES) {
      throw new Error(`"${file.name}" passa de 1,4 MB. Envie um PDF menor.`)
    }
    return { filename: file.name, contentType: file.type, base64: await fileToBase64(file) }
  }
  const image = await prepareImage(file)
  if (image.blob.size > CLAIM_FILE_MAX_BYTES) {
    throw new Error(`"${file.name}" ficou grande demais mesmo reduzida.`)
  }
  return {
    filename: file.name.replace(/\.[^.]*$/, '') + '.jpg',
    contentType: 'image/jpeg',
    base64: await fileToBase64(image.blob),
  }
}
