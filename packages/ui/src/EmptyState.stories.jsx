import { Button } from './Button.jsx'
import { EmptyState } from './EmptyState.jsx'

export default {
  title: 'Feedback/EmptyState',
  component: EmptyState,
  args: {
    heading: 'No applications yet',
    description: 'Applications forwarded by your ITDA will appear here.',
    pattern: 'pathway',
  },
  argTypes: { pattern: { control: 'select', options: ['pathway', 'sunrise', 'woven'] } },
  parameters: {
    docs: {
      description: {
        component:
          'Shown when there is nothing to list yet. Includes a decorative line-art pattern (hidden from screen readers). Patterns appear only in empty states and page headers.',
      },
    },
  },
}

export const Pathway = {}
export const Sunrise = {
  args: {
    pattern: 'sunrise',
    heading: 'No opportunities match',
    description: 'Try removing a filter or check again next week.',
  },
}
export const WithAction = {
  args: {
    pattern: 'woven',
    heading: 'You have not applied yet',
    description: 'Browse open opportunities for your ITDA.',
    action: <Button>Browse opportunities</Button>,
  },
}
export const Telugu = {
  args: {
    heading: 'ఇంకా దరఖాస్తులు లేవు',
    description: 'మీ ITDA పంపిన దరఖాస్తులు ఇక్కడ కనిపిస్తాయి.',
  },
  decorators: [
    (Story) => (
      <div lang="te">
        <Story />
      </div>
    ),
  ],
}
