import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import te from './locales/te.json'
import settingsEn from './locales/settings.en.json'
import settingsTe from './locales/settings.te.json'
import settingsHi from './locales/settings.hi.json'
import authHi from './locales/auth.hi.json'

const savedLanguage = window.localStorage.getItem('yuvatha-language')
const supportedLanguages = ['en', 'te', 'hi']
const initialLanguage = supportedLanguages.includes(savedLanguage) ? savedLanguage : 'te'
document.documentElement.lang = initialLanguage

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: { ...en, settings: settingsEn } },
    te: { translation: { ...te, settings: settingsTe } },
    hi: {
      translation: {
        ...en,
        auth: { ...en.auth, ...authHi },
        nav: {
          ...en.nav,
          home: 'होम',
          settings: 'सेटिंग्स',
          logout: 'लॉग आउट',
          opportunities: 'अवसर',
          trainings: 'प्रशिक्षण',
          help: 'सहायता',
          notifications: 'सूचनाएँ',
          profile: 'प्रोफ़ाइल',
          login: 'लॉगिन',
          register: 'पंजीकरण',
        },
        settings: settingsHi,
      },
    },
  },
  lng: initialLanguage,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
})

i18n.on('languageChanged', (language) => {
  const supportedLanguage = supportedLanguages.includes(language) ? language : 'en'
  window.localStorage.setItem('yuvatha-language', supportedLanguage)
  document.documentElement.lang = supportedLanguage
  document.title = i18n.t('app.pageTitle')
})

document.title = i18n.t('app.pageTitle')

export default i18n
