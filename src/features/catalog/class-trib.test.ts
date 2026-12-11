import { describe, expect, it } from 'vitest'
import type { ClassTribOption } from './catalog-api'
import { filterClassTribs, groupClassTribs } from './class-trib'

const option = (code: string, description: string, treatment: string): ClassTribOption => ({
  code,
  cst: code.slice(0, 3),
  description,
  treatment,
  reductionCbs: 0,
  reductionIbs: 0,
})

const TABLE = [
  option('000001', 'Situações tributadas integralmente pelo IBS e CBS.', 'Tributação integral'),
  option(
    '000005',
    'Operação com EAC destinado à mistura com gasolina A, mas com saída do biocombustível',
    'Tributação integral',
  ),
  option('200003', 'Vendas de produtos destinados à alimentação humana (Anexo I)', 'Alíquota zero'),
]

describe('filterClassTribs', () => {
  it('sem busca: todas', () => {
    expect(filterClassTribs(TABLE, '  ')).toHaveLength(3)
  })

  it('palavras sem diferenciar acentos, todas precisam aparecer', () => {
    expect(filterClassTribs(TABLE, 'alimentação').map((o) => o.code)).toEqual(['200003'])
    expect(filterClassTribs(TABLE, 'ALIMENTACAO humana').map((o) => o.code)).toEqual(['200003'])
    expect(filterClassTribs(TABLE, 'tributacao integral').map((o) => o.code)).toEqual([
      '000001',
      '000005',
    ])
    expect(filterClassTribs(TABLE, 'alimentação gasolina')).toEqual([])
  })

  it('número é o começo do código', () => {
    expect(filterClassTribs(TABLE, '200').map((o) => o.code)).toEqual(['200003'])
    expect(filterClassTribs(TABLE, '0000').map((o) => o.code)).toEqual(['000001', '000005'])
  })
})

describe('groupClassTribs', () => {
  it('agrupa pelo CST na ordem da tabela', () => {
    expect(groupClassTribs(TABLE).map(([cst, items]) => [cst, items.length])).toEqual([
      ['000', 2],
      ['200', 1],
    ])
  })
})
