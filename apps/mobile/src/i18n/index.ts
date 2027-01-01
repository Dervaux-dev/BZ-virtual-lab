import 'intl-pluralrules'
import { createInstance } from 'i18next'
import { initReactI18next } from 'react-i18next'
import { en, fr, rw } from '@bz/core'

export const defaultNS = 'translation'
export const resources = {
  en: { translation: en },
  fr: { translation: fr },
  rw: { translation: rw },
} as const

const instance = createInstance()

/**
 * Turn a raw translation key into readable text so a missing string never
 * leaks a dotted key into the UI (e.g. `practical.steps.lab` becomes
 * "Lab").
 */
function humanizeKey(key: string): string {
  const leaf = key.split('.').filter(Boolean).pop() ?? key
  const spaced = leaf
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : key
}

void instance.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
  returnNull: false,
  parseMissingKeyHandler: (key, defaultValue) => defaultValue ?? humanizeKey(key),
})

export default instance
