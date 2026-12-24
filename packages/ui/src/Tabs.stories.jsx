import { Tabs } from './Tabs.jsx'

export default {
  title: 'Navigation/Tabs',
  component: Tabs,
  args: {
    label: 'Application details',
    items: [
      { id: 'profile', label: 'Profile', content: 'Student profile details.' },
      { id: 'documents', label: 'Documents', content: 'Verified documents.' },
      { id: 'history', label: 'History', content: 'Every status change, newest first.' },
    ],
  },
  parameters: {
    docs: {
      description: {
        component:
          'ARIA tabs with automatic activation. Tab moves into the tab list and then to the panel; ArrowLeft/ArrowRight move between tabs; Home and End jump to the first and last.',
      },
    },
  },
}

export const Default = {}
export const SecondTabSelected = { args: { defaultValue: 'documents' } }
