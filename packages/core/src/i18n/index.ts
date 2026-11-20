import { en } from './en'
import { fr } from './fr'
import { rw } from './rw'

export const translations = {
  en,
  fr,
  rw,
} as const

export type Language = keyof typeof translations

export { en, fr, rw }
