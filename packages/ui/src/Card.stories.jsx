import { Button } from './Button.jsx'
import { Card } from './Card.jsx'
import { StatusPill } from './StatusPill.jsx'

export default {
  title: 'Components/Card',
  component: Card,
  parameters: {
    docs: {
      description: {
        component:
          'A raised surface for grouping related content. Use `as="article"` or `as="section"` when the content stands alone.',
      },
    },
  },
}

export const Default = {
  render: () => (
    <Card className="max-w-md">
      <h2 className="font-heading text-lg font-bold">Student profile</h2>
      <p className="mt-2 text-text-secondary">Verified profile information.</p>
    </Card>
  ),
}

export const Opportunity = {
  render: () => (
    <Card as="article" className="grid max-w-md gap-3">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-heading text-lg font-bold">Skill training: Solar technician</h2>
        <StatusPill label="Open" variant="approved" />
      </div>
      <p className="text-text-secondary">
        Three-month residential course at Paderu. Stipend and certificate on completion.
      </p>
      <div>
        <Button>View details</Button>
      </div>
    </Card>
  ),
}
