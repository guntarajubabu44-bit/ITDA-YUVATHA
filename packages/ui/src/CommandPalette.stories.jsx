import { CommandPalette } from './CommandPalette.jsx'

const commands = [
  { id: 'applications', label: 'Open applications', keywords: 'review queue' },
  { id: 'opportunities', label: 'Browse opportunities', keywords: 'jobs training schemes' },
  { id: 'reports', label: 'View reports', keywords: 'analytics' },
  { id: 'profile', label: 'Edit my profile', keywords: 'account settings' },
]

export default {
  title: 'Overlays/CommandPalette',
  component: CommandPalette,
  args: { commands },
  parameters: {
    docs: {
      description: {
        component:
          'Search-and-run menu. Ctrl+K (⌘K on Mac) or the button opens it; type to filter; ArrowUp/ArrowDown move; Enter runs the command; Escape closes and returns focus.',
      },
      story: { inline: false, iframeHeight: 420 },
    },
  },
}

export const Closed = {}
export const Open = { args: { defaultOpen: true } }
