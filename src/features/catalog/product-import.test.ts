import { describe, expect, it } from 'vitest'
import template from '../../../public/modelo-produtos.csv?raw'
import { normalizeHeader, parseProductSheet } from './product-import'

describe('parseProductSheet', () => {
  it('lê a planilha-modelo', () => {
    const { rows, ignoredColumns } = parseProductSheet(template)
    expect(rows).toHaveLength(8)
    expect(ignoredColumns).toEqual([])
    expect(rows[1]).toEqual({
      line: 3,
      produto: 'Camiseta Básica',
      marca: 'Minha Marca',
      descricao: 'Algodão 100%',
      sku: 'CAM-AZUL-P',
      atributo1: 'Cor',
      valor1: 'Azul',
      atributo2: 'Tamanho',
      valor2: 'P',
      custo: '15,00',
      preco: '49,90',
    })
  })

  it('aceita cabeçalho com acentos, maiúsculas e nomes alternativos', () => {
    const { rows, ignoredColumns } = parseProductSheet(
      'Nome do Produto;SKU;Código de Barras;Preço;Estoque\nCaneca;C1;7891234567895;39,90;10',
    )
    expect(rows[0]).toEqual({
      line: 2,
      produto: 'Caneca',
      sku: 'C1',
      codigo_barras: '7891234567895',
      preco: '39,90',
    })
    expect(ignoredColumns).toEqual(['Estoque'])
  })

  it('pula linhas vazias mantendo o número da linha do Excel', () => {
    const { rows } = parseProductSheet('produto;sku\nA;1\n;\nB;2')
    expect(rows.map((r) => r.line)).toEqual([2, 4])
  })

  it('exige as colunas produto e sku', () => {
    expect(() => parseProductSheet('nome;preco\nCaneca;10')).toThrow(/"sku"/)
  })

  it('recusa planilha sem produtos', () => {
    expect(() => parseProductSheet('produto;sku\n')).toThrow(/não tem linhas/)
  })

  it('normalizeHeader', () => {
    expect(normalizeHeader(' Código de-Barras ')).toBe('codigo_de_barras')
  })
})
