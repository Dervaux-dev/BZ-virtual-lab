import { create } from 'zustand'
import * as SecureStore from 'expo-secure-store'
import { DEFAULT_SCHOOL_LEVEL, normaliseLevel, type SchoolLevel } from '@bz/core'

const STORAGE_KEY = 'bz.mobile.school-level'

interface LevelState {
  level: SchoolLevel
  hydrated: boolean
  hydrate(): Promise<void>
  setLevel(level: SchoolLevel): Promise<void>
}

export const useLevel = create<LevelState>((set) => ({
  level: DEFAULT_SCHOOL_LEVEL,
  hydrated: false,

  async hydrate() {
    try {
      const saved = await SecureStore.getItemAsync(STORAGE_KEY)
      set({ level: normaliseLevel(saved), hydrated: true })
    } catch {
      set({ hydrated: true })
    }
  },

  async setLevel(level) {
    set({ level })
    try {
      await SecureStore.setItemAsync(STORAGE_KEY, level)
    } catch {
      // The choice still applies for this session when storage is unavailable.
    }
  },
}))
