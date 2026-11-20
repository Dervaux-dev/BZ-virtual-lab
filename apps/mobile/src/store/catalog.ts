import { create } from 'zustand'
import { itemTypes, itemsForSubject, subjects, type ItemType, type Subject, type SubjectInfo } from '@bz/core'

interface CatalogState {
  subjects: SubjectInfo[]
  itemsBySubject: Record<Subject, ItemType[]>
  loading: boolean
  error: string | null
  loadCatalog(): Promise<void>
}

export const useCatalog = create<CatalogState>((set) => ({
  subjects: subjects,
  itemsBySubject: {
    chemistry: itemsForSubject('chemistry'),
    biology: itemsForSubject('biology'),
    physics: itemsForSubject('physics'),
  },
  loading: false,
  error: null,

  async loadCatalog() {
    // Already bundled from @bz/core for instant offline access
    set({
      subjects,
      itemsBySubject: {
        chemistry: itemsForSubject('chemistry'),
        biology: itemsForSubject('biology'),
        physics: itemsForSubject('physics'),
      },
      loading: false,
    })
  },
}))
