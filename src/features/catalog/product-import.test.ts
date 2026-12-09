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
      condicao: 'novo',
      garantia: '30 dias',
      tipo_garantia: 'vendedor',
      peso_kg: '0,2',
      comprimento_cm: '30',
      largura_cm: '20',
      altura_cm: '3',
      ncm: '6109.10.00',
      origem: '0',
      cfop_estado: '5102',
      cfop_fora_estado: '6102',
      csosn: '102',
      cst_ibs_cbs: '000',
      cclasstrib: '000001',
      imagens:
        'https://www.example.com/fotos/camiseta-azul-frente.jpg|https://www.example.com/fotos/camiseta-azul-costas.jpg',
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

  it('aceita nomes alternativos das colunas fiscais', () => {
    const { rows } = parseProductSheet(
      'produto;sku;CFOP mesmo estado;CFOP interestadual;CST IBS/CBS;Classificação tributária\nCaneca;C1;5102;6102;000;000001',
    )
    expect(rows[0]).toMatchObject({
      cfop_estado: '5102',
      cfop_fora_estado: '6102',
      cst_ibs_cbs: '000',
      cclasstrib: '000001',
    })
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

  it('aceita nomes alternativos das colunas de anúncio', () => {
    const { rows } = parseProductSheet(
      'produto;sku;Peso;Comprimento;Largura;Altura;Condição;Tipo de garantia;Prazo de garantia\nCaneca;C1;0,4;10;10;10;novo;fábrica;1 ano',
    )
    expect(rows[0]).toMatchObject({
      peso_kg: '0,4',
      comprimento_cm: '10',
      largura_cm: '10',
      altura_cm: '10',
      condicao: 'novo',
      tipo_garantia: 'fábrica',
      garantia: '1 ano',
    })
  })

  it('normalizeHeader', () => {
    expect(normalizeHeader(' Código de-Barras ')).toBe('codigo_de_barras')
  })
})
