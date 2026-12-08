import { describe, expect, it } from 'vitest'
import { assignableRoles, canManageMember, canManageTeam, invitationLink } from './team'

const owner = { id: 'o', role: 'owner' as const }
const admin = { id: 'a', role: 'admin' as const }

describe('regras da equipe no front', () => {
  it('só dono e administrador gerenciam a equipe', () => {
    expect(canManageTeam('owner')).toBe(true)
    expect(canManageTeam('admin')).toBe(true)
    expect(canManageTeam('operator')).toBe(false)
  })

  it('administrador só dá o papel de operador', () => {
    expect(assignableRoles('owner')).toEqual(['admin', 'operator'])
    expect(assignableRoles('admin')).toEqual(['operator'])
    expect(assignableRoles('operator')).toEqual([])
  })

  it('ninguém mexe em si mesmo nem no dono; administrador só em operadores', () => {
    expect(canManageMember(owner, owner)).toBe(false)
    expect(canManageMember(admin, owner)).toBe(false)
    expect(canManageMember(owner, { id: 'x', role: 'admin' })).toBe(true)
    expect(canManageMember(admin, { id: 'x', role: 'admin' })).toBe(false)
    expect(canManageMember(admin, { id: 'x', role: 'operator' })).toBe(true)
  })

  it('o token do convite vai no fragmento da URL', () => {
    expect(invitationLink('https://app.com', 'abc')).toBe('https://app.com/convite#abc')
  })
})
