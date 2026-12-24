import { Select } from './Select.jsx'

/**
 * Chooses the interface language. Each option is marked with its own `lang`, so screen
 * readers pronounce "తెలుగు" or "हिन्दी" correctly (WCAG 3.1.2). Set `syncDocumentLang`
 * to update `<html lang>` when the choice changes.
 */
export function LanguageSwitcher({
  label = 'Language',
  value,
  languages,
  onChange,
  syncDocumentLang = false,
}) {
  return (
    <Select
      label={label}
      onChange={(event) => {
        const code = event.target.value
        if (syncDocumentLang && typeof document !== 'undefined') {
          document.documentElement.lang = code
        }
        onChange?.(code)
      }}
      options={languages.map((language) => ({
        value: language.code,
        label: language.label,
        lang: language.lang || language.code,
      }))}
      value={value}
    />
  )
}
