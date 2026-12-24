import { describe, expect, it } from 'vitest'
import { clearFilterParams, updateFilterParams } from './filterParams'

describe('discovery filters stay in the URL', () => {
  it('preserves other filters and resets pagination when a filter changes', () => {
    const next = updateFilterParams(new URLSearchParams('itda=pad&page=4&sort=newest'), 'category', 'group2')
    expect(next.toString()).toBe('itda=pad&sort=newest&category=group2')
  })

  it('removes a cleared value and all filters when requested', () => {
    expect(updateFilterParams(new URLSearchParams('itda=pad&page=3'), 'itda', '').toString()).toBe('')
    expect(clearFilterParams().toString()).toBe('')
  })
})
