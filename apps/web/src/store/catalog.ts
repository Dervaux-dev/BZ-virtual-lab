import { create } from 'zustand'
import { itemsForSubject, subjects as bundledSubjects } from '@bz/core'
import { api, ApiError } from '../lib/api'
import type { ItemType, Subject, SubjectInfo } from '../lib/types'

interface CatalogState {
  subjects: SubjectInfo[]
  itemsBySubject: Partial<Record<Subject, ItemType[]>>
  loadingSubject: Subject | null
  error: string | null
  loadSubjects(): Promise<void>
  loadSubject(subject: Subject): Promise<void>
}

export const useCatalog = create<CatalogState>((set, get) => ({
  subjects: bundledSubjects,
  itemsBySubject: {
    chemistry: itemsForSubject('chemistry'),
    biology: itemsForSubject('biology'),
    physics: itemsForSubject('physics'),
  },
  loadingSubject: null,
  error: null,

  async loadSubjects() {
    try {
      const subjects = await api.getSubjects()
      set({ subjects, error: null })
    } catch (error) {
      set({ error: error instanceof ApiError ? error.message : 'Failed to load subjects' })
    }
  },

  async loadSubject(subject) {
    if (get().itemsBySubject[subject]) return
    set({ loadingSubject: subject, error: null })
    try {
      const items = await api.getItems(subject)
      set((state) => ({
        itemsBySubject: { ...state.itemsBySubject, [subject]: items },
        loadingSubject: null,
      }))
    } catch (error) {
      set({
        loadingSubject: null,
        error: error instanceof ApiError ? error.message : 'Failed to load catalog',
      })
    }
  },
}))
