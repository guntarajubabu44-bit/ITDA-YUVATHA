import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { colorTokens, designTokens, semanticColorTokens } from '../src/tokens.js'

// Vitest runs from the package folder.
const css = readFileSync(resolve(process.cwd(), 'src/tokens.css'), 'utf8')
const [lightBlock, darkBlock] = css.split(/\.dark,\s*\[data-theme='dark'\]/)

function cssVariable(block, name) {
  return block.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim()
}

// WCAG relative luminance contrast for "r g b" channel strings.
function contrast(first, second) {
  const luminance = (value) => {
    const [r, g, b] = value
      .split(/\s+/)
      .map(Number)
      .map((channel) => {
        const c = channel / 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a)
  return (lighter + 0.05) / (darker + 0.05)
}

describe('The Pathway design tokens', () => {
  it('exposes all required color scales and preserves the saffron alias', () => {
    expect(Object.keys(colorTokens)).toEqual([
      'forest',
      'turmeric',
      'terracotta',
      'cream',
      'ink',
      'slate',
      'green',
      'teal',
      'navy',
    ])
    expect(colorTokens.forest[600]).toBe('#6500a8')
    expect(colorTokens.turmeric[400]).toBe('#f28c28')
    expect(colorTokens.green[600]).toBe('#087a58')
    expect(colorTokens.teal[500]).toBe('#008c91')
    expect(colorTokens.navy[900]).toBe('#102b5c')
    expect(colorTokens.cream[50]).toBe('#f5f7fc')
    expect(designTokens.colors.saffron).toBe(colorTokens.turmeric)
    expect(Object.keys(semanticColorTokens)).toEqual([
      'surface',
      'surface-raised',
      'surface-muted',
      'text-primary',
      'text-secondary',
      'border',
      'border-strong',
      'focus',
      'success',
      'warning',
      'danger',
      'info',
      'accent',
      'on-accent',
    ])
  })

  it('keeps every colour scale value in tokens.css in step with tokens.js', () => {
    for (const [scale, shades] of Object.entries(colorTokens)) {
      for (const [step, value] of Object.entries(shades)) {
        if (step === 'DEFAULT') continue
        expect(cssVariable(lightBlock, `pathway-${scale}-${step}`), `${scale}-${step}`).toBe(value)
      }
    }
  })

  it('defines every semantic colour for both light and dark themes', () => {
    for (const name of Object.keys(semanticColorTokens)) {
      expect(cssVariable(lightBlock, `pathway-${name}`), `light ${name}`).toMatch(/^\d+ \d+ \d+$/)
      expect(cssVariable(darkBlock, `pathway-${name}`), `dark ${name}`).toMatch(/^\d+ \d+ \d+$/)
    }
  })

  it('meets WCAG contrast for text and control borders in both themes', () => {
    for (const [theme, block] of [
      ['light', lightBlock],
      ['dark', darkBlock],
    ]) {
      const value = (name) =>
        cssVariable(block, `pathway-${name}`) || cssVariable(lightBlock, `pathway-${name}`)
      for (const text of [
        'text-primary',
        'text-secondary',
        'success',
        'warning',
        'danger',
        'info',
        'accent',
      ]) {
        expect(
          contrast(value(text), value('surface')),
          `${theme} ${text} on surface`,
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          contrast(value(text), value('surface-muted')),
          `${theme} ${text} on surface-muted`,
        ).toBeGreaterThanOrEqual(4.5)
      }
      expect(
        contrast(value('on-accent'), value('accent')),
        `${theme} on-accent`,
      ).toBeGreaterThanOrEqual(4.5)
      expect(
        contrast(value('border-strong'), value('surface')),
        `${theme} control border`,
      ).toBeGreaterThanOrEqual(3)
      expect(
        contrast(value('focus'), value('surface')),
        `${theme} focus ring`,
      ).toBeGreaterThanOrEqual(3)
    }
  })

  it('provides touch, typography, shape, elevation, and motion tokens', () => {
    expect(designTokens.minHeight.touch).toBe('44px')
    expect(designTokens.minWidth.touch).toBe('44px')
    expect(designTokens.fontFamily.heading).toContain('Manrope')
    expect(designTokens.fontFamily.sans).toContain('Noto Sans')
    expect(designTokens.fontFamily.sans).toContain('Noto Sans Telugu')
    expect(designTokens.fontFamily.sans).toContain('Noto Sans Devanagari')
    expect(designTokens.borderRadius.pathway).toBeDefined()
    expect(designTokens.borderRadius.card).toBe('var(--pathway-radius-card)')
    expect(designTokens.boxShadow.card).toBe('var(--pathway-shadow-card)')
    expect(designTokens.transitionDuration.fast).toBe('120ms')
    for (const name of [
      'motion-fast',
      'motion-normal',
      'motion-slow',
      'radius-control',
      'shadow-overlay',
      'space-4',
    ]) {
      expect(cssVariable(lightBlock, `pathway-${name}`), name).toBeDefined()
    }
  })
})
