import { StatusPill } from './StatusPill.jsx'

export default {
  title: 'Components/StatusPill',
  component: StatusPill,
  args: { label: 'Pending State review', variant: 'pending' },
  argTypes: {
    variant: { control: 'select', options: ['pending', 'approved', 'rejected', 'neutral'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Application status as text plus a shape, so it reads without colour. It is not a live region; announce changes with a Toast.',
      },
    },
  },
}

export const Pending = {}
export const Approved = { args: { variant: 'approved', label: 'Approved' } }
export const Rejected = { args: { variant: 'rejected', label: 'Rejected' } }
export const Neutral = { args: { variant: 'neutral', label: 'Draft' } }
export const AllStatuses = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <StatusPill label="Draft" variant="neutral" />
      <StatusPill label="Pending State review" variant="pending" />
      <StatusPill label="Approved" variant="approved" />
      <StatusPill label="Rejected" variant="rejected" />
    </div>
  ),
}
