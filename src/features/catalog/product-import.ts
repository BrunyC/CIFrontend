import { parseCsv } from '@/lib/csv'
import type { ImportRow } from './catalog-api'

/** Mesmo limite do backend. */
export const MAX_IMPORT_ROWS = 2000
export const TEMPLATE_URL = '/modelo-produtos.csv'

type Column = Exclude<keyof ImportRow, 'line'>

const COLUMNS: Column[] = [
  'produto',
  'marca',
  'descricao',
  'sku',
  'atributo1',
  'valor1',
  'atributo2',
  'valor2',
  'atributo3',
  'valor3',
  'codigo_barras',
  'custo',
  'preco',
  'imagens',
  'modelo',
  'condicao',
  'garantia',
  'tipo_garantia',
  'peso_kg',
  'comprimento_cm',
  'largura_cm',
  'altura_cm',
  'ncm',
  'origem',
  'cest',
  'cfop_estado',
  'cfop_fora_estado',
  'csosn',
  'cst_ibs_cbs',
  'cclasstrib',
]

/** Nomes alternativos aceitos no cabeçalho (já normalizados). */
const ALIASES: Record<string, Column> = {
  nome: 'produto',
  nome_do_produto: 'produto',
  codigo_de_barras: 'codigo_barras',
  ean: 'codigo_barras',
  gtin: 'codigo_barras',
  preco_de_venda: 'preco',
  custo_unitario: 'custo',
  fotos: 'imagens',
  imagem: 'imagens',
  foto: 'imagens',
  url_imagem: 'imagens',
  url_imagens: 'imagens',
  urls_imagens: 'imagens',
  url_das_imagens: 'imagens',
  links_das_fotos: 'imagens',
  peso: 'peso_kg',
  peso_em_kg: 'peso_kg',
  comprimento: 'comprimento_cm',
  largura: 'largura_cm',
  altura: 'altura_cm',
  origem_da_mercadoria: 'origem',
  origem_fiscal: 'origem',
  codigo_ncm: 'ncm',
  codigo_cest: 'cest',
  cfop_mesmo_estado: 'cfop_estado',
  cfop_dentro_do_estado: 'cfop_estado',
  cfop_estadual: 'cfop_estado',
  cfop_outro_estado: 'cfop_fora_estado',
  cfop_fora_do_estado: 'cfop_fora_estado',
  cfop_interestadual: 'cfop_fora_estado',
  cst_ibs: 'cst_ibs_cbs',
  'cst_ibs/cbs': 'cst_ibs_cbs',
  c_class_trib: 'cclasstrib',
  cclass_trib: 'cclasstrib',
  classificacao_tributaria: 'cclasstrib',
  tipo_de_garantia: 'tipo_garantia',
  prazo_de_garantia: 'garantia',
  prazo_garantia: 'garantia',
}

/** "Código de barras" -> "codigo_de_barras". */
export function normalizeHeader(header: string): string {
  return header
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
}

export interface ParsedSheet {
  rows: ImportRow[]
  /** Colunas da planilha que não reconhecemos (serão ignoradas). */
  ignoredColumns: string[]
}

/**
 * Converte o texto do CSV nas linhas enviadas à API.
 * O número da linha segue o Excel: cabeçalho = 1, primeiro produto = 2.
 * Lança Error com mensagem para o usuário se a planilha for inválida.
 */
export function parseProductSheet(text: string): ParsedSheet {
  const table = parseCsv(text)
  const [header, ...data] = table
  if (!header || header.every((h) => !h.trim())) {
    throw new Error('A planilha está vazia.')
  }

  const mapping = header.map((h) => {
    const key = normalizeHeader(h)
    return (COLUMNS as string[]).includes(key) ? (key as Column) : (ALIASES[key] ?? null)
  })
  const missing = (['produto', 'sku'] as const).filter((c) => !mapping.includes(c))
  if (missing.length > 0) {
    throw new Error(
      `A planilha precisa das colunas ${missing.map((c) => `"${c}"`).join(' e ')}. Baixe o modelo para ver o formato.`,
    )
  }

  const rows: ImportRow[] = []
  data.forEach((cells, index) => {
    if (cells.every((c) => !c.trim())) return
    const row: ImportRow = { line: index + 2 }
    mapping.forEach((column, i) => {
      const value = cells[i]?.trim()
      if (column && value) row[column] = value
    })
    rows.push(row)
  })

  if (rows.length === 0) throw new Error('A planilha não tem linhas de produto.')
  if (rows.length > MAX_IMPORT_ROWS) {
    throw new Error(
      `A planilha tem ${rows.length} linhas. O máximo por importação é ${MAX_IMPORT_ROWS}: divida em mais de um arquivo.`,
    )
  }

  return {
    rows,
    ignoredColumns: header.filter((h, i) => h.trim() && mapping[i] === null),
  }
}
