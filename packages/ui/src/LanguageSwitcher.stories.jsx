import { useState } from 'react'
import { LanguageSwitcher } from './LanguageSwitcher.jsx'

const languages = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
]

function ControlledSwitcher(props) {
  const [value, setValue] = useState(props.value || 'en')
  return (
    <div className="max-w-xs">
      <LanguageSwitcher {...props} onChange={setValue} value={value} />
    </div>
  )
}

export default {
  title: 'Forms/LanguageSwitcher',
  component: LanguageSwitcher,
  args: { languages, value: 'en' },
  render: (args) => <ControlledSwitcher {...args} />,
  parameters: {
    docs: {
      description: {
        component:
          'Interface language picker. Each language is written in its own script and marked with `lang`, so screen readers pronounce it correctly. `syncDocumentLang` updates `<html lang>`.',
      },
    },
  },
}

export const English = {}
export const Telugu = { args: { value: 'te', label: 'భాష' } }
