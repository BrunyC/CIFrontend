/**
 * Leitura de CSV sem dependências.
 *
 * - Separador detectado pela primeira linha: `;` (Excel em português), `,` ou tab.
 * - Aspas duplas (RFC 4180): células com separador, quebra de linha ou `""`.
 * - Remove o BOM do início.
 */
export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, '')
  const delimiter = detectDelimiter(input)
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false

  for (let i = 0; i < input.length; i++) {
    const char = input[i]
    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          cell += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        cell += char
      }
    } else if (char === '"' && cell === '') {
      inQuotes = true
    } else if (char === delimiter) {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  const counts = { ';': 0, ',': 0, '\t': 0 }
  let inQuotes = false
  for (const char of firstLine) {
    if (char === '"') inQuotes = !inQuotes
    else if (!inQuotes && char in counts) counts[char as keyof typeof counts]++
  }
  const [best] = Object.entries(counts).sort((a, b) => b[1] - a[1])
  return best[1] > 0 ? best[0] : ';'
}

/**
 * Lê o arquivo como texto. Tenta UTF-8; se não for UTF-8 válido, usa
 * Windows-1252 (o "CSV" simples do Excel em português salva assim).
 * Acentos embaralhados ("fÃ¡brica") são consertados: ver `fixMojibake`.
 */
export async function readTextFile(file: Blob): Promise<string> {
  const buffer = await file.arrayBuffer()
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    return new TextDecoder('windows-1252').decode(buffer)
  }
  return fixMojibake(text)
}

/** Caracteres do Windows-1252 entre 0x80 e 0x9F (os demais têm o mesmo código). */
const CP1252_HIGH: Record<string, number> = {
  '€': 0x80,
  '‚': 0x82,
  ƒ: 0x83,
  '„': 0x84,
  '…': 0x85,
  '†': 0x86,
  '‡': 0x87,
  ˆ: 0x88,
  '‰': 0x89,
  Š: 0x8a,
  '‹': 0x8b,
  Œ: 0x8c,
  Ž: 0x8e,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '•': 0x95,
  '–': 0x96,
  '—': 0x97,
  '˜': 0x98,
  '™': 0x99,
  š: 0x9a,
  '›': 0x9b,
  œ: 0x9c,
  ž: 0x9e,
  Ÿ: 0x9f,
}

/**
 * Trechos com cara de UTF-8 lido como Windows-1252: um caractere de início
 * (Â a ô) seguido de 1 a 3 de continuação (bytes 0x80 a 0xBF).
 */
const MOJIBAKE = new RegExp(
  `[\\u00C2-\\u00F4][\\u0080-\\u00BF${Object.keys(CP1252_HIGH).join('')}]{1,3}`,
  'g',
)

/**
 * Conserta acentos embaralhados: quando a planilha é aberta como Windows-1252
 * e salva de novo em UTF-8, "fábrica" vira "fÃ¡brica". Cada trecho suspeito
 * volta aos bytes originais e só é trocado se eles formarem UTF-8 válido, então
 * texto correto (ex.: "NÃO", "Ação") não muda.
 */
export function fixMojibake(text: string): string {
  return text.replace(MOJIBAKE, (match) => {
    const bytes = [...match].map((char) => CP1252_HIGH[char] ?? char.charCodeAt(0))
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes))
    } catch {
      return match
    }
  })
}
