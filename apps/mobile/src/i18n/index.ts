import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { en, fr, rw } from '@bz/core'

export const defaultNS = 'translation'
export const resources = {
  en: { translation: en },
  fr: { translation: fr },
  rw: { translation: rw },
} as const

void i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
})

export default i18n
