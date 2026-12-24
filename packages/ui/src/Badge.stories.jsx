import { Badge } from './Badge.jsx'

export default {
  title: 'Components/Badge',
  component: Badge,
  args: { children: 'Verified' },
  argTypes: {
    variant: { control: 'select', options: ['neutral', 'success', 'warning', 'danger', 'info'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'A compact, non-interactive label. The text carries the meaning; colour only reinforces it.',
      },
    },
  },
}

export const Neutral = { args: { children: 'Draft' } }
export const Success = { args: { variant: 'success' } }
export const Warning = { args: { variant: 'warning', children: 'Expires soon' } }
export const Danger = { args: { variant: 'danger', children: 'Missing document' } }
export const Info = { args: { variant: 'info', children: 'New' } }
