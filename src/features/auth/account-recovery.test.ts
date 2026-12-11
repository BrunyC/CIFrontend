import { describe, expect, it } from 'vitest'
import { needsEmailConfirmation, newPasswordSchema } from './account-recovery'

describe('newPasswordSchema', () => {
  it('8 a 128 caracteres e as duas iguais', () => {
    expect(
      newPasswordSchema.safeParse({ password: 'curta', confirmPassword: 'curta' }).success,
    ).toBe(false)
    const diff = newPasswordSchema.safeParse({
      password: 'senha-boa-1',
      confirmPassword: 'outra-1234',
    })
    expect(diff.success).toBe(false)
    expect(diff.error?.issues[0].path).toEqual(['confirmPassword'])
    expect(
      newPasswordSchema.safeParse({ password: 'senha-boa-1', confirmPassword: 'senha-boa-1' })
        .success,
    ).toBe(true)
  })
})

describe('needsEmailConfirmation', () => {
  it('só quando o backend diz que não está confirmado', () => {
    expect(needsEmailConfirmation({ emailVerified: false })).toBe(true)
    expect(needsEmailConfirmation({ emailVerified: true })).toBe(false)
    expect(needsEmailConfirmation({})).toBe(false)
  })
})
