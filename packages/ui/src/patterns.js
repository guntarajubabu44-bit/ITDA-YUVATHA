import pathwayPattern from './patterns/pathway.svg'
import sunrisePattern from './patterns/sunrise.svg'
import wovenPattern from './patterns/woven.svg'

/**
 * The Pathway line-art set: abstract hill paths, a rising sun and a woven lattice.
 * Decorative only. Use them in EmptyState and PageHeader, never behind body text or
 * inside forms and data.
 */
export const patterns = {
  pathway: pathwayPattern,
  sunrise: sunrisePattern,
  woven: wovenPattern,
}

export const patternNames = Object.keys(patterns)
