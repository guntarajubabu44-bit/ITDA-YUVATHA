import { useTranslation } from 'react-i18next'
import i18n, { SUPPORTED_LANGUAGES } from '../i18n'
import en from './locales/en.json'
import hi from './locales/hi.json'
import te from './locales/te.json'

// The redesigned UI keeps its strings in their own namespace so the classic UI is untouched.
// English is complete; Telugu and Hindi are scaffolded and fall back to English.
export const NS = 'next'
const bundles = { en, te, hi }
for (const language of SUPPORTED_LANGUAGES) {
  i18n.addResourceBundle(language, NS, bundles[language] || {}, true, true)
}

export function useNextTranslation() {
  return useTranslation(NS)
}

export function formatDate(
  value,
  language,
  options = { day: 'numeric', month: 'short', year: 'numeric' },
) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(`${language}-IN`, options).format(date)
}

export function formatTime(value, language) {
  return formatDate(value, language, { hour: 'numeric', minute: '2-digit' })
}

export { SUPPORTED_LANGUAGES }
