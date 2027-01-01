import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en'
import fr from './fr'
import rw from './rw'

const savedLocale = localStorage.getItem('bz.locale') ?? 'en'

/**
 * Turn a raw translation key into readable text so a missing string never
 * leaks a dotted key into the UI (e.g. `teacher.studentTasksTitle` becomes
 * "Student tasks title").
 */
function humanizeKey(key: string): string {
  const leaf = key.split('.').filter(Boolean).pop() ?? key
  const spaced = leaf
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : key
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    rw: { translation: rw },
    fr: { translation: fr },
  },
  lng: savedLocale,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
  parseMissingKeyHandler: (key, defaultValue) => defaultValue ?? humanizeKey(key),
})

i18n.on('languageChanged', (locale) => {
  localStorage.setItem('bz.locale', locale)
})

export default i18n
