import { useState } from 'react'
import { Combobox } from './Combobox.jsx'

const mandals = [
  'Ananthagiri',
  'Araku Valley',
  'Chintapalle',
  'Dumbriguda',
  'Gudem Kothaveedhi',
  'Hukumpeta',
  'Koyyuru',
  'Munchingiputtu',
  'Paderu',
  'Pedabayalu',
].map((name) => ({ value: name.toLowerCase().replace(/\s+/g, '-'), label: name }))

function ControlledCombobox(props) {
  const [value, setValue] = useState(props.value || '')
  return (
    <div className="max-w-sm">
      <Combobox {...props} onChange={setValue} value={value} />
      <p className="mt-24 text-sm text-text-secondary">Selected: {value || 'none'}</p>
    </div>
  )
}

export default {
  title: 'Forms/Combobox',
  component: Combobox,
  args: { label: 'Mandal', options: mandals, placeholder: 'Type to search mandals' },
  render: (args) => <ControlledCombobox {...args} />,
  parameters: {
    docs: {
      description: {
        component:
          'Searchable list (ARIA 1.2 combobox). Type to filter; ArrowDown/ArrowUp move through options; Enter chooses; Escape closes the list and restores the last choice without closing a surrounding dialog.',
      },
    },
  },
}

export const Default = {}
export const Preselected = { args: { value: 'paderu' } }
export const Disabled = { args: { disabled: true } }
