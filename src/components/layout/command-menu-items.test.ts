import { describe, expect, it } from 'vitest'
import { matchesQuery, menuShortcuts, normalize } from './command-menu-items'

const find = (q: string) =>
  menuShortcuts()
    .filter((s) => matchesQuery(s.keywords, q))
    .map((s) => s.label)

describe('busca de telas e atalhos', () => {
  it('ignora acentos e maiúsculas', () => {
    expect(normalize('Anúncios')).toBe('anuncios')
    expect(find('ANUNCIOS')).toContain('Anúncios')
    expect(find('nota')).toContain('Nota fiscal')
  })

  it('acha atalhos por palavras relacionadas', () => {
    expect(find('planilha')).toEqual(['Importar produtos por planilha'])
    expect(find('criar')).toEqual(
      expect.arrayContaining(['Novo pedido', 'Novo produto', 'Novo kit']),
    )
  })

  it('todas as palavras precisam aparecer', () => {
    expect(find('novo kit')).toEqual(['Novo kit'])
  })

  it('oferece o Financeiro (deixou de ser "em breve")', () => {
    expect(find('financeiro')).toContain('Financeiro')
  })

  it('acha contas a pagar por "boleto" ou "despesa"', () => {
    expect(find('boleto')).toContain('Contas a pagar')
    expect(find('despesas')).toContain('Contas a pagar')
  })

  it('esconde telas sem permissão (operador sem o financeiro)', () => {
    const labels = menuShortcuts((p) => p !== 'finance.view').map((s) => s.label)
    expect(labels).not.toContain('Financeiro')
    expect(labels).not.toContain('Contas a pagar')
    expect(labels).toContain('Pedidos')
  })

  it('sem busca: atalhos primeiro, depois as telas', () => {
    const all = menuShortcuts()
    expect(all[0].kind).toBe('action')
    expect(all.at(-1)?.kind).toBe('page')
  })
})
