import { useState } from 'react'
import { Input, Select } from '../../components/ui'

export default function SearchableLocationSelect({
  label,
  searchLabel,
  searchPlaceholder,
  value,
  options,
  placeholder,
  onChange,
  disabled,
}) {
  const [search, setSearch] = useState('')
  const filteredOptions = options.filter((option) =>
    option.label.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  )

  return (
    <div className="min-w-0 space-y-2">
      <Input
        label={searchLabel}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={searchPlaceholder}
        disabled={disabled || options.length === 0}
      />
      <Select
        label={label}
        value={value}
        onChange={onChange}
        options={filteredOptions}
        placeholder={placeholder}
        disabled={disabled || options.length === 0}
      />
    </div>
  )
}
