import { Input } from './Input.jsx'

export default {
  title: 'Forms/Input',
  component: Input,
  args: { label: 'Full name', placeholder: 'As on your Aadhaar card' },
  parameters: {
    docs: {
      description: {
        component:
          'Text input with a persistent visible label. `hint` and `error` are linked with `aria-describedby`; `error` also sets `aria-invalid`.',
      },
    },
  },
}

export const Default = {}
export const WithHint = {
  args: { label: 'Mobile number', hint: '10 digits, no country code.', inputMode: 'numeric' },
}
export const WithError = {
  args: { label: 'Email', defaultValue: 'asha@', error: 'Enter a valid email address.' },
}
export const Disabled = {
  args: { label: 'Application ID', defaultValue: 'YUV-2026-000001', disabled: true },
}
