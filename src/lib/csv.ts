/**
 * Leitura de CSV sem dependências.
 *
 * - Separador detectado pela primeira linha: `;` (Excel em português), `,` ou tab.
 * - Aspas duplas (RFC 4180): células com separador, quebra de linha ou `""`.
 * - Remove o BOM do início.
 */
export function parseCsv(text: string): string[][] {
  const input = text.replace(/^FEFF/, '')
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
 */
export async function readTextFile(file: Blob): Promise<string> {
  const buffer = await file.arrayBuffer()
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    return new TextDecoder('windows-1252').decode(buffer)
  }
}
