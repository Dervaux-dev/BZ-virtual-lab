import { create } from 'zustand'
import type { Subject } from '../lib/types'
import { getStorageEstimate, type InstalledPackRecord } from '../services/localDb'
import type { QualityMode } from '../features/device-detection/detectDevice'
import { installSubjectPack, listInstalledPacks, removeSubjectPack } from '../features/packs/packService'

type SubjectMap<T> = Record<Subject, T>

interface PackState {
  installed: Partial<SubjectMap<InstalledPackRecord>>
  progress: SubjectMap<number | null>
  errors: SubjectMap<string | null>
  storage: { usageBytes: number; quotaBytes: number } | null
  hydrated: boolean
  hydrate(): Promise<void>
  install(subject: Subject, mode: QualityMode): Promise<void>
  remove(subject: Subject): Promise<void>
}

const emptyProgress = (): SubjectMap<number | null> => ({
  chemistry: null,
  biology: null,
  physics: null,
})

const emptyErrors = (): SubjectMap<string | null> => ({
  chemistry: null,
  biology: null,
  physics: null,
})

export const usePacks = create<PackState>((set, get) => ({
  installed: {},
  progress: emptyProgress(),
  errors: emptyErrors(),
  storage: null,
  hydrated: false,

  async hydrate() {
    const [records, storage] = await Promise.all([
      listInstalledPacks(),
      getStorageEstimate(),
    ])
    const installed: Partial<SubjectMap<InstalledPackRecord>> = {}
    for (const record of records) {
      installed[record.subject] = record
    }
    set({ installed, storage, hydrated: true })
  },

  async install(subject, mode) {
    set((state) => ({
      progress: { ...state.progress, [subject]: 0 },
      errors: { ...state.errors, [subject]: null },
    }))
    try {
      const record = await installSubjectPack(subject, mode, (fraction) => {
        set((state) => ({
          progress: { ...state.progress, [subject]: fraction },
        }))
      })
      const storage = await getStorageEstimate()
      set((state) => ({
        installed: { ...state.installed, [subject]: record },
        progress: { ...state.progress, [subject]: null },
        storage,
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Download failed.'
      set((state) => ({
        progress: { ...state.progress, [subject]: null },
        errors: { ...state.errors, [subject]: message },
      }))
    }
  },

  async remove(subject) {
    set((state) => ({
      errors: { ...state.errors, [subject]: null },
    }))
    try {
      await removeSubjectPack(subject)
      const nextInstalled = { ...get().installed }
      delete nextInstalled[subject]
      const storage = await getStorageEstimate()
      set({ installed: nextInstalled, storage })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Remove failed.'
      set((state) => ({
        errors: { ...state.errors, [subject]: message },
      }))
    }
  },
}))
