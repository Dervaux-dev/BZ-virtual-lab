import { create } from 'zustand'
import { DEFAULT_SCHOOL_LEVEL, normaliseLevel, type SchoolLevel } from '@bz/core'

const STORAGE_KEY = 'bz.school-level'

function readSavedLevel(): SchoolLevel {
  try {
    return normaliseLevel(localStorage.getItem(STORAGE_KEY))
  } catch {
    return DEFAULT_SCHOOL_LEVEL
  }
}

interface LevelState {
  level: SchoolLevel
  setLevel(level: SchoolLevel): void
}

export const useLevel = create<LevelState>((set) => ({
  level: readSavedLevel(),
  setLevel(level) {
    try {
      localStorage.setItem(STORAGE_KEY, level)
    } catch {
      // Storage may be unavailable; the choice still applies this session.
    }
    set({ level })
  },
}))
