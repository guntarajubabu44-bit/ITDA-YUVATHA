import { ConnectionStatus } from './ConnectionStatus.jsx'

const labels = {
  connected: 'Live',
  connecting: 'Connecting…',
  reconnecting: 'Reconnecting…',
  offline: 'Offline',
  idle: 'Not connected',
}

export default {
  title: 'Feedback/ConnectionStatus',
  component: ConnectionStatus,
  args: { status: 'connected', labels },
  argTypes: {
    status: {
      control: 'select',
      options: ['connected', 'connecting', 'reconnecting', 'offline', 'idle'],
    },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Whether live updates are flowing. Always shows a text label; changes are announced politely.',
      },
    },
  },
}

export const Connected = {}
export const Reconnecting = { args: { status: 'reconnecting' } }
export const Offline = { args: { status: 'offline' } }
