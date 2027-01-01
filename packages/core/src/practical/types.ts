import type { Subject } from '../types'
import type { SchoolLevel } from './levels'

export type PracticalLocale = 'en' | 'fr' | 'rw'

export interface PracticalStep {
  title: string
  body: string
}

export interface PracticalQuestion {
  id: string
  prompt: string
  options: string[]
  /** Index of the correct option in `options`. */
  answer: number
  explanation: string
}

export interface PracticalContent {
  goal: string
  prediction: {
    prompt: string
    options: string[]
    /** Index of the best prediction. */
    answer: number
    feedback: string
  }
  materials: string[]
  steps: PracticalStep[]
  observation: string[]
  explanation: string[]
  /** Short check given before the practical, used to measure learning gain. */
  preQuestions: PracticalQuestion[]
  /** Check given after the practical. */
  questions: PracticalQuestion[]
}

export interface Practical {
  id: string
  subject: Subject
  level: SchoolLevel
  title: string
  topic: string
  minutes: number
  /** True when the practical has its own interactive apparatus in the app. */
  interactive: boolean
  content: Record<PracticalLocale, PracticalContent>
}

export function practicalContent(practical: Practical, locale: string): PracticalContent {
  if (locale === 'fr' || locale === 'rw') return practical.content[locale]
  return practical.content.en
}

export function practicalsForLevel(
  practicals: readonly Practical[],
  level: SchoolLevel,
): Practical[] {
  return practicals.filter((practical) => practical.level === level)
}

export function findPractical(
  practicals: readonly Practical[],
  id: string,
): Practical | undefined {
  return practicals.find((practical) => practical.id === id)
}
