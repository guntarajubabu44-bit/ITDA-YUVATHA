import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from '../src/Button.jsx'

describe('Button', () => {
  it('renders an accessible button with a non-submitting default type', () => {
    render(<Button>Save changes</Button>)

    expect(screen.getByRole('button', { name: 'Save changes' })).toHaveAttribute('type', 'button')
  })

  it('preserves disabled state and a caller-provided type', () => {
    render(
      <Button type="submit" disabled>
        Submit
      </Button>,
    )

    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Submit' })).toHaveAttribute('type', 'submit')
  })
})
