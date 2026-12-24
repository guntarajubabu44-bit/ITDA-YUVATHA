import { DatePicker } from './DatePicker.jsx'

export default {
  title: 'Forms/DatePicker',
  component: DatePicker,
  args: { label: 'Date of birth', hint: 'Registration age range: 18–30 years.' },
  parameters: {
    docs: {
      description: {
        component:
          'Native `<input type="date">`: the browser supplies a keyboard-operable calendar and the user’s locale format. Pass `min` and `max` to limit the range.',
      },
    },
  },
}

export const Default = {}
export const WithRange = { args: { min: '1996-01-01', max: '2008-12-31' } }
export const WithError = {
  args: { defaultValue: '2022-05-06', error: 'You must be between 18 and 30 years old.' },
}
