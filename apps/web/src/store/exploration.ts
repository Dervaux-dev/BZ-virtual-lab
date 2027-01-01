import { create } from 'zustand'
import type { Subject } from '../lib/types'

const STORAGE_KEY = 'bz.expedition'

export const EXPLORATION_ORDER: Subject[] = ['chemistry', 'biology', 'physics']

export interface LabExploration {
  completedAt: string
  completions: number
}

type ExplorationMap = Partial<Record<Subject, LabExploration>>

function readStored(): ExplorationMap {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return {}
    const result: ExplorationMap = {}
    for (const subject of EXPLORATION_ORDER) {
      const entry = (parsed as Record<string, unknown>)[subject]
      if (!entry || typeof entry !== 'object') continue
      const { completions, completedAt } = entry as Partial<LabExploration>
      if (typeof completions !== 'number' || completions < 1) continue
      result[subject] = {
        completions: Math.floor(completions),
        completedAt: typeof completedAt === 'string' ? completedAt : new Date().toISOString(),
      }
    }
    return result
  } catch {
    return {}
  }
}

function persist(completed: ExplorationMap): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(completed))
  } catch {
    // Storage can be blocked (private mode); progress still lasts for this session.
  }
}

interface ExplorationState {
  completed: ExplorationMap
  markCompleted(subject: Subject): void
  clearProgress(): void
}

// Small, device-local record of which lab missions the student has finished.
// It lets a completed mission point the student at a lab they have not tried yet.
export const useExploration = create<ExplorationState>((set, get) => ({
  completed: readStored(),

  markCompleted(subject) {
    const previous = get().completed[subject]
    const next: ExplorationMap = {
      ...get().completed,
      [subject]: {
        completedAt: new Date().toISOString(),
        completions: (previous?.completions ?? 0) + 1,
      },
    }
    persist(next)
    set({ completed: next })
  },

  clearProgress() {
    persist({})
    set({ completed: {} })
  },
}))
