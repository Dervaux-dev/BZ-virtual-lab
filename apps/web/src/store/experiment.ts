import { create } from 'zustand'
import type { Connection, Experiment, Item, ItemType, Subject } from '../lib/types'
import type { RunResult } from '../simulation/types'

interface ExperimentState {
  id: string | null
  name: string
  subject: Subject
  items: Item[]
  connections: Connection[]
  selectedId: string | null
  zoom: number
  results: RunResult | null
  setSubject(subject: Subject): void
  setName(name: string): void
  newExperiment(subject: Subject): void
  loadExperiment(experiment: Experiment): void
  markSaved(experiment: Experiment): void
  addItem(type: ItemType, position: { x: number; y: number }): void
  moveItem(id: string, position: { x: number; y: number }): void
  updateItemLabel(id: string, label: string): void
  updateItemRotation(id: string, rotation: number): void
  updateItemProp(id: string, key: string, value: unknown): void
  removeItem(id: string): void
  selectItem(id: string | null): void
  setZoom(zoom: number): void
  setResults(result: RunResult | null): void
}

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `item-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`
}

const DEFAULT_NAME = 'Untitled experiment'

export const useExperiment = create<ExperimentState>((set) => ({
  id: null,
  name: DEFAULT_NAME,
  subject: 'chemistry',
  items: [],
  connections: [],
  selectedId: null,
  zoom: 1,
  results: null,

  setSubject(subject) {
    set({ subject })
  },

  setName(name) {
    set({ name })
  },

  newExperiment(subject) {
    set({
      id: null,
      name: DEFAULT_NAME,
      subject,
      items: [],
      connections: [],
      selectedId: null,
      zoom: 1,
      results: null,
    })
  },

  loadExperiment(experiment) {
    set({
      id: experiment.id,
      name: experiment.name,
      subject: experiment.subject,
      items: experiment.items,
      connections: experiment.connections,
      selectedId: null,
      zoom: 1,
      results: null,
    })
  },

  markSaved(experiment) {
    set({ id: experiment.id, name: experiment.name, subject: experiment.subject })
  },

  addItem(type, position) {
    const item: Item = {
      id: createId(),
      typeId: type.id,
      label: '',
      position,
      rotation: 0,
      props: { ...type.defaultProps },
    }
    set((state) => ({ items: [...state.items, item], selectedId: item.id }))
  },

  moveItem(id, position) {
    set((state) => ({
      items: state.items.map((item) => (item.id === id ? { ...item, position } : item)),
    }))
  },

  updateItemLabel(id, label) {
    set((state) => ({
      items: state.items.map((item) => (item.id === id ? { ...item, label } : item)),
    }))
  },

  updateItemRotation(id, rotation) {
    set((state) => ({
      items: state.items.map((item) => (item.id === id ? { ...item, rotation } : item)),
    }))
  },

  updateItemProp(id, key, value) {
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id ? { ...item, props: { ...item.props, [key]: value } } : item,
      ),
    }))
  },

  removeItem(id) {
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
      selectedId: state.selectedId === id ? null : state.selectedId,
    }))
  },

  selectItem(id) {
    set({ selectedId: id })
  },

  setZoom(zoom) {
    set({ zoom: Math.min(2, Math.max(0.5, zoom)) })
  },

  setResults(result) {
    set({ results: result })
  },
}))
