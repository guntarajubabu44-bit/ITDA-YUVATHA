import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Card } from '../src/Card.jsx'

describe('Card', () => {
  it('renders children in the requested semantic container', () => {
    render(
      <Card as="section" aria-label="Application summary">
        Total applications
      </Card>,
    )

    expect(screen.getByRole('region', { name: 'Application summary' })).toHaveTextContent(
      'Total applications',
    )
  })
})
