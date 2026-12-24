import { Button } from './Button.jsx'
import { PageHeader } from './PageHeader.jsx'

export default {
  title: 'Layout/PageHeader',
  component: PageHeader,
  args: {
    eyebrow: 'Paderu ITDA',
    title: 'Applications',
    description: 'Review applications from tribal youth in your ITDA.',
    pattern: 'pathway',
  },
  argTypes: { pattern: { control: 'select', options: ['pathway', 'sunrise', 'woven', null] } },
  parameters: {
    docs: {
      description: {
        component:
          'Page title band. The decorative line-art sits at the edge and is hidden from screen readers. Uses `<h1>` by default; set `headingLevel` when nested.',
      },
    },
  },
}

export const Default = {}
export const WithActions = {
  args: { pattern: 'woven', actions: <Button>Export list</Button> },
}
export const WithoutPattern = { args: { pattern: null } }
