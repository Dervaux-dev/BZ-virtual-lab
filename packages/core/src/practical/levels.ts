export const SCHOOL_LEVELS = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'] as const

export type SchoolLevel = (typeof SCHOOL_LEVELS)[number]

export const DEFAULT_SCHOOL_LEVEL: SchoolLevel = 'S1'

export function isSchoolLevel(value: unknown): value is SchoolLevel {
  return typeof value === 'string' && (SCHOOL_LEVELS as readonly string[]).includes(value)
}

export function normaliseLevel(value: unknown, fallback: SchoolLevel = DEFAULT_SCHOOL_LEVEL): SchoolLevel {
  return isSchoolLevel(value) ? value : fallback
}
