import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import te from './locales/te.json'

const savedLanguage = window.localStorage.getItem('yuvatha-language')
const initialLanguage = savedLanguage === 'en' ? 'en' : 'te'
document.documentElement.lang = initialLanguage

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, te: { translation: te } },
  lng: initialLanguage,
  fallbackLng: 'te',
  interpolation: { escapeValue: false },
  returnNull: false,
})

i18n.on('languageChanged', (language) => {
  window.localStorage.setItem('yuvatha-language', language === 'en' ? 'en' : 'te')
  document.documentElement.lang = language === 'en' ? 'en' : 'te'
  document.title = i18n.t('app.pageTitle')
})

document.title = i18n.t('app.pageTitle')

export default i18n
