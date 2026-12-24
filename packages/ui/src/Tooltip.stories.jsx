import { Tooltip } from './Tooltip.jsx'

export default {
  title: 'Feedback/Tooltip',
  component: Tooltip,
  args: { content: 'Your application ID is on the acknowledgement receipt.' },
  render: (args) => (
    <div className="pt-16">
      <Tooltip {...args}>
        <button
          className="min-h-touch rounded-lg px-3 py-2 text-text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          type="button"
        >
          Where can I find my ID?
        </button>
      </Tooltip>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        component:
          'Short supplementary text for a focusable control, linked with `aria-describedby`. Opens on hover and focus, stays open while hovered, and Escape dismisses it (WCAG 1.4.13). Never put essential information only in a tooltip.',
      },
    },
  },
}

export const Default = {}
export const Below = { args: { side: 'bottom' } }
