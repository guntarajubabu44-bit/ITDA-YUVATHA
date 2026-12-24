import { Skeleton } from './Skeleton.jsx'

export default {
  title: 'Feedback/Skeleton',
  component: Skeleton,
  args: { lines: 3 },
  parameters: {
    docs: {
      description: {
        component:
          'Placeholder bars while content loads. Screen readers hear `label` (“Loading…”) once, not the bars. The pulse stops when the user prefers reduced motion.',
      },
    },
  },
}

export const ThreeLines = {}
export const SingleLine = { args: { lines: 1, label: 'Loading profile…' } }
