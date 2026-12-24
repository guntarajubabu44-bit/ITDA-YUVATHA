import { Select } from './Select.jsx'

const qualifications = [
  { value: '', label: 'Choose qualification' },
  { value: 'ssc', label: 'SSC (10th)' },
  { value: 'inter', label: 'Intermediate' },
  { value: 'degree', label: 'Degree' },
]

export default {
  title: 'Forms/Select',
  component: Select,
  args: { label: 'Qualification', options: qualifications },
  parameters: {
    docs: {
      description: {
        component:
          'Native `<select>` for short, fixed lists. Keeps the platform keyboard and screen-reader behaviour. For long or searchable lists use Combobox.',
      },
    },
  },
}

export const Default = {}
export const WithError = { args: { error: 'Choose your highest qualification.' } }
