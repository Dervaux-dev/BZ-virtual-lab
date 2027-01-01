import * as SecureStore from 'expo-secure-store'

export type PracticalPhase = 'pre' | 'post'

export interface PracticalScore {
  practicalId: string
  phase: PracticalPhase
  score: number
  total: number
  at: string
}

const STORAGE_KEY = 'bz.mobile.practical.results'

export async function readScores(): Promise<PracticalScore[]> {
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY)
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

export async function recordScore(score: Omit<PracticalScore, 'at'>): Promise<void> {
  try {
    const next = [...(await readScores()), { ...score, at: new Date().toISOString() }].slice(-100)
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Results are a convenience; the practical still works without storage.
  }
}

export async function latestScore(
  practicalId: string,
  phase: PracticalPhase,
): Promise<PracticalScore | null> {
  const matches = (await readScores()).filter(
    (entry) => entry.practicalId === practicalId && entry.phase === phase,
  )
  return matches.length > 0 ? matches[matches.length - 1] : null
}
