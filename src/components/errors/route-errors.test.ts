import { describe, expect, it, vi } from 'vitest'
import { errorDetails, isChunkLoadError, reloadOnceForNewVersion } from './route-errors'

describe('isChunkLoadError', () => {
  it('reconhece a falha ao baixar uma tela nos navegadores comuns', () => {
    expect(
      isChunkLoadError(
        new TypeError('Failed to fetch dynamically imported module: https://x/assets/a.js'),
      ),
    ).toBe(true)
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(isChunkLoadError(new Error('error loading dynamically imported module'))).toBe(true)
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
  })
})

describe('reloadOnceForNewVersion', () => {
  it('recarrega uma vez e não de novo em seguida', () => {
    const data = new Map<string, string>()
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: data.set.bind(data) }
    const reload = vi.fn()
    expect(reloadOnceForNewVersion(storage, reload, 1_000_000)).toBe(true)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(reloadOnceForNewVersion(storage, reload, 1_010_000)).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
    // Passado o intervalo (outra atualização mais tarde), recarrega de novo.
    expect(reloadOnceForNewVersion(storage, reload, 1_040_000)).toBe(true)
  })
})

describe('errorDetails', () => {
  it('pilha do erro ou o valor recebido', () => {
    const err = new Error('quebrou')
    expect(errorDetails(err)).toContain('quebrou')
    expect(errorDetails({ status: 500 })).toContain('"status": 500')
  })
})
