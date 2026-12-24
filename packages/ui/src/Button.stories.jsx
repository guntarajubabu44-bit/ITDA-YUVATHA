import { Button } from './Button.jsx'

export default {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Continue' },
  argTypes: {
    variant: { control: 'select', options: ['primary', 'secondary', 'danger'] },
    disabled: { control: 'boolean' },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Actions. 44px minimum target, visible focus ring, native `<button>` keyboard behaviour (Enter and Space). Defaults to `type="button"` so it never submits a form by accident.',
      },
    },
  },
}

export const Primary = {}
export const Secondary = { args: { variant: 'secondary', children: 'Save draft' } }
export const Danger = { args: { variant: 'danger', children: 'Withdraw application' } }
export const Disabled = { args: { disabled: true, children: 'Submitting…' } }
export const Telugu = { args: { children: 'కొనసాగించు' } }
