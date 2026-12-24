import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import te from './locales/te.json'
import { resolveUiVariant } from './services/uiFlag'

// Telugu and English are complete for the classic UI. Hindi is scaffolded for the redesigned UI
// and falls back to English wherever a translation is missing.
export const SUPPORTED_LANGUAGES = ['te', 'en', 'hi']
const STORAGE_KEY = 'yuvatha-language'

function supported(language) {
  return SUPPORTED_LANGUAGES.includes(language) ? language : null
}

function savedLanguage() {
  try {
    return supported(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

// The redesigned UI starts in English; the classic UI keeps its Telugu default.
const initialLanguage = savedLanguage() || (resolveUiVariant() === 'next' ? 'en' : 'te')
document.documentElement.lang = initialLanguage

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, te: { translation: te } },
  lng: initialLanguage,
  supportedLngs: SUPPORTED_LANGUAGES,
  fallbackLng: { en: ['te'], default: ['en'] },
  interpolation: { escapeValue: false },
  returnNull: false,
  returnEmptyString: false,
})

i18n.on('languageChanged', (language) => {
  const next = supported(language) || 'te'
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Storage can be unavailable in private browsing; the choice applies to this visit only.
  }
  document.documentElement.lang = next
  document.title = i18n.t('app.pageTitle')
})

document.title = i18n.t('app.pageTitle')

export default i18n
