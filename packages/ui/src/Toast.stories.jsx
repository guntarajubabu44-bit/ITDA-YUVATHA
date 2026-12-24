import { Toast } from './Toast.jsx'

export default {
  title: 'Feedback/Toast',
  component: Toast,
  args: { title: 'Saved', children: 'Your changes are saved.', variant: 'success' },
  argTypes: { variant: { control: 'select', options: ['success', 'warning', 'error', 'info'] } },
  parameters: {
    docs: {
      description: {
        component:
          'Result of an action. Errors use `role="alert"`; others `role="status"`. Toasts stay until dismissed so people have time to read them.',
      },
    },
  },
}

export const Success = {}
export const Info = {
  args: {
    variant: 'info',
    title: 'Application forwarded',
    children: 'The State team will review it next.',
  },
}
export const Warning = {
  args: {
    variant: 'warning',
    title: 'Certificate expires soon',
    children: 'Upload a renewed copy before 31 March.',
  },
}
export const ErrorToast = {
  name: 'Error',
  args: {
    variant: 'error',
    title: 'Upload failed',
    children: 'Check your connection and try again.',
  },
}
export const Dismissible = { args: { onDismiss: () => {} } }
