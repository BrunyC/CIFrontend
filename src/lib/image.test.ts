import { describe, expect, it } from 'vitest'
import { fitInside } from './image'

describe('fitInside', () => {
  it('reduz pelo maior lado mantendo a proporção', () => {
    expect(fitInside(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
    expect(fitInside(1000, 3000, 1600)).toEqual({ width: 533, height: 1600 })
  })

  it('não amplia imagens menores', () => {
    expect(fitInside(800, 600, 1600)).toEqual({ width: 800, height: 600 })
  })
})
