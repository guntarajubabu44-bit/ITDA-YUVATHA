import { describe, expect, it } from 'vitest'
import { resolveUiVariant, UI_STORAGE_KEY } from './uiFlag'

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    values,
  }
}

describe('resolveUiVariant', () => {
  it('defaults to the classic UI', () => {
    expect(resolveUiVariant({ search: '', storage: memoryStorage(), buildDefault: '' })).toBe(
      'classic',
    )
  })

  it('uses the build default when nothing is remembered', () => {
    expect(resolveUiVariant({ search: '', storage: memoryStorage(), buildDefault: 'next' })).toBe(
      'next',
    )
  })

  it('lets the URL override and remembers the choice', () => {
    const storage = memoryStorage()
    expect(resolveUiVariant({ search: '?ui=next', storage, buildDefault: 'classic' })).toBe('next')
    expect(storage.values.get(UI_STORAGE_KEY)).toBe('next')
    expect(resolveUiVariant({ search: '', storage, buildDefault: 'classic' })).toBe('next')
  })

  it('keeps the old UI reachable even when the build default is next', () => {
    const storage = memoryStorage()
    expect(resolveUiVariant({ search: '?ui=classic', storage, buildDefault: 'next' })).toBe(
      'classic',
    )
  })

  it('ignores unknown values and storage errors', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
    }
    expect(resolveUiVariant({ search: '?ui=beta', storage: broken, buildDefault: 'x' })).toBe(
      'classic',
    )
    expect(resolveUiVariant({ search: '?ui=next', storage: broken })).toBe('next')
  })
})
