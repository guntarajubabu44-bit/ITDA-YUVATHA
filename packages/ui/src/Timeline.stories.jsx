import { Timeline } from './Timeline.jsx'

export default {
  title: 'Data/Timeline',
  component: Timeline,
  args: {
    label: 'Application history',
    items: [
      {
        id: 'submitted',
        title: 'Submitted',
        description: 'Application received.',
        date: '2026-02-26',
        dateLabel: '26 Feb 2026',
      },
      {
        id: 'verified',
        title: 'Documents verified by ITDA',
        description: 'Caste and income certificates checked.',
        date: '2026-03-01',
        dateLabel: '1 Mar 2026',
      },
      { id: 'pending', title: 'Pending State review', date: '2026-03-02', dateLabel: '2 Mar 2026' },
    ],
  },
  parameters: {
    docs: {
      description: {
        component:
          'An ordered list of events, newest first. Dates use `<time datetime>`; pass `dateLabel` for a localised display.',
      },
    },
  },
}

export const Default = {}
export const SingleEvent = {
  args: { items: [{ id: 'submitted', title: 'Submitted', date: '2026-02-26' }] },
}
