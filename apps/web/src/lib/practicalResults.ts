export type PracticalPhase = 'pre' | 'post'

export interface PracticalScore {
  practicalId: string
  phase: PracticalPhase
  score: number
  total: number
  at: string
}

const STORAGE_KEY = 'bz.practical.results'

export function readScores(): PracticalScore[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (entry): entry is PracticalScore =>
        Boolean(entry) &&
        typeof (entry as PracticalScore).practicalId === 'string' &&
        ((entry as PracticalScore).phase === 'pre' || (entry as PracticalScore).phase === 'post') &&
        typeof (entry as PracticalScore).score === 'number' &&
        typeof (entry as PracticalScore).total === 'number',
    )
  } catch {
    return []
  }
}

export function recordScore(score: Omit<PracticalScore, 'at'>): void {
  try {
    const next = [...readScores(), { ...score, at: new Date().toISOString() }].slice(-100)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Results are a convenience; the practical still works without storage.
  }
}

export function latestScore(practicalId: string, phase: PracticalPhase): PracticalScore | null {
  const matches = readScores().filter(
    (entry) => entry.practicalId === practicalId && entry.phase === phase,
  )
  return matches.length > 0 ? matches[matches.length - 1] : null
}
