import { describe, expect, it } from 'vitest'
import { canGoBack } from './history'

describe('canGoBack', () => {
  it('só depois de navegar dentro do app', () => {
    expect(canGoBack({ idx: 2, key: 'a' })).toBe(true)
    expect(canGoBack({ idx: 0, key: 'default' })).toBe(false)
    expect(canGoBack(null)).toBe(false)
    expect(canGoBack({})).toBe(false)
  })
})
