import { describe, expect, it } from 'vitest'
import { fixMojibake, parseCsv, readTextFile } from './csv'

describe('parseCsv', () => {
  it('lê CSV com ponto e vírgula (Excel em português) e remove o BOM', () => {
    expect(parseCsv('\uFEFFproduto;preco\r\nCaneca;39,90\r\n')).toEqual([
      ['produto', 'preco'],
      ['Caneca', '39,90'],
    ])
  })

  it('detecta vírgula como separador', () => {
    expect(parseCsv('produto,sku\nCaneca,C1')).toEqual([
      ['produto', 'sku'],
      ['Caneca', 'C1'],
    ])
  })

  it('aceita aspas com separador, quebra de linha e aspas escapadas', () => {
    const csv = 'produto;descricao\n"Caneca; branca";"Linha 1\nLinha ""2"""\n'
    expect(parseCsv(csv)).toEqual([
      ['produto', 'descricao'],
      ['Caneca; branca', 'Linha 1\nLinha "2"'],
    ])
  })

  it('mantém células vazias', () => {
    expect(parseCsv('a;b;c\n1;;3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '', '3'],
    ])
  })
})

describe('readTextFile', () => {
  it('lê UTF-8', async () => {
    const file = new Blob([new TextEncoder().encode('Camiseta Básica')])
    expect(await readTextFile(file)).toBe('Camiseta Básica')
  })

  it('conserta acentos embaralhados (aberto como Windows-1252 e salvo em UTF-8)', async () => {
    const file = new Blob([new TextEncoder().encode('fÃ¡brica;AlgodÃ£o;CafÃ© â€“ 100%')])
    expect(await readTextFile(file)).toBe('fábrica;Algodão;Café – 100%')
  })

  it('cai para Windows-1252 quando não é UTF-8 válido', async () => {
    // "Básica" em Windows-1252: á = 0xE1
    const file = new Blob([new Uint8Array([0x42, 0xe1, 0x73, 0x69, 0x63, 0x61])])
    expect(await readTextFile(file)).toBe('Básica')
  })
})

describe('fixMojibake', () => {
  it('não altera texto correto', () => {
    for (const text of ['NÃO', 'Ação', 'Camiseta Básica', 'Pão de queijo', 'AÇÚCAR', 'Â', 'ô']) {
      expect(fixMojibake(text)).toBe(text)
    }
  })

  it('conserta só os trechos embaralhados', () => {
    expect(fixMojibake('Garantia de fÃ¡brica, NÃO')).toBe('Garantia de fábrica, NÃO')
  })
})
