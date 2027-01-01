import { create } from 'zustand'
import { LIQUID_COLORS, REAGENTS } from '@bz/core'
import type { Connection, ConnectionEndpoint, Experiment, Item, ItemType, ReagentAddition, ReagentPhase, Subject } from '../lib/types'
import type { RunResult } from '../simulation/types'

export type RunState = 'ready' | 'running' | 'paused' | 'completed' | 'failed'
export type SimulationSpeed = 1 | 2 | 5 | 10 | 30

export interface PourAction {
  id: string
  targetId: string
  sourceId?: string
  reagent: string
  label: string
  amount: number
  phase: ReagentPhase
  color: string
  startedAt: number
  duration: number
}

export interface LastAddition {
  label: string
  amount: number
  phase: ReagentPhase
  targetLabel: string
  unit: string
  at: string
}

interface ExperimentState {
  id: string | null
  name: string
  subject: Subject
  items: Item[]
  connections: Connection[]
  selectedId: string | null
  zoom: number
  results: RunResult | null
  runState: RunState
  pendingResult: RunResult | null
  runProgress: number
  simulationSpeed: SimulationSpeed
  pour: PourAction | null
  lastAddition: LastAddition | null
  setSubject(subject: Subject): void
  setName(name: string): void
  newExperiment(subject: Subject): void
  loadNeutralisationDemo(name: string): void
  loadExperiment(experiment: Experiment): void
  loadDraft(draft: { subject: Subject; id: string | null; name: string; items: Item[]; connections: Connection[] }): void
  markSaved(experiment: Experiment): void
  addItem(type: ItemType, position: { x: number; y: number }): void
  moveItem(id: string, position: { x: number; y: number }): void
  nudgeItem(id: string, dx: number, dy: number): void
  updateItemLabel(id: string, label: string): void
  updateItemRotation(id: string, rotation: number): void
  updateItemProp(id: string, key: string, value: unknown): void
  removeItem(id: string): void
  addConnection(from: ConnectionEndpoint, to: ConnectionEndpoint, kind?: string): void
  removeConnection(id: string): void
  selectItem(id: string | null): void
  setZoom(zoom: number): void
  pourIntoVessel(targetId: string, reagent: string, amount: number, sourceId?: string): void
  pourSelectedIntoVessel(sourceId: string, targetId: string): void
  completePour(actionId: string): void
  toggleBurner(id: string): void
  placeUnderBeaker(burnerId: string, beakerId: string): void
  setResults(result: RunResult | null): void
  startRun(result: RunResult): void
  pauseRun(): void
  resumeRun(): void
  resetRun(): void
  setSimulationSpeed(speed: SimulationSpeed): void
}

const VESSELS = new Set(['beaker', 'test-tube', 'flask'])
const RUN_DURATION_MS = 2400
const RUN_TICK_MS = 80
const POUR_DURATION_MS = 1800

let runTimer: ReturnType<typeof setTimeout> | null = null
let pourTimer: ReturnType<typeof setTimeout> | null = null

function clearRunTimer(): void {
  if (runTimer !== null) {
    clearTimeout(runTimer)
    runTimer = null
  }
}

function clearPourTimer(): void {
  if (pourTimer !== null) {
    clearTimeout(pourTimer)
    pourTimer = null
  }
}

function clampLevel(value: number): number {
  return Math.min(100, Math.max(0, value))
}

function numberProp(props: Record<string, unknown>, key: string, fallback: number): number {
  const value = props[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function colorKey(hex: string): string {
  return Object.keys(LIQUID_COLORS).find((key) => LIQUID_COLORS[key].toLowerCase() === hex.toLowerCase()) ?? 'clear'
}

function trimReagentAdditions(
  additions: ReagentAddition[],
  reagent: string,
  amount: number,
  phase: ReagentPhase,
): ReagentAddition[] {
  let remaining = amount
  const result: ReagentAddition[] = []
  for (const addition of additions) {
    if (remaining <= 0 || addition.reagent !== reagent || addition.phase !== phase) {
      result.push(addition)
      continue
    }
    const taken = Math.min(addition.amount, remaining)
    remaining -= taken
    const left = addition.amount - taken
    if (left > 1e-9) result.push({ ...addition, amount: left })
  }
  return result
}

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `item-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`
}

const DEFAULT_NAME = 'Untitled experiment'

export const useExperiment = create<ExperimentState>((set, get) => {
  const finishRun = (result: RunResult): void => {
    clearRunTimer()
    set({
      results: result,
      pendingResult: null,
      runState: result.status === 'completed' ? 'completed' : 'failed',
      runProgress: 1,
    })
  }

  const scheduleRunTick = (): void => {
    clearRunTimer()
    runTimer = setTimeout(() => {
      runTimer = null
      const state = get()
      if (state.runState !== 'running' || !state.pendingResult) return
      const progress = Math.min(1, state.runProgress + (RUN_TICK_MS * state.simulationSpeed) / RUN_DURATION_MS)
      if (progress >= 1) {
        finishRun(state.pendingResult)
        return
      }
      set({ runProgress: progress })
      scheduleRunTick()
    }, RUN_TICK_MS)
  }

  const completePour = (actionId: string): void => {
    const action = get().pour
    if (!action || action.id !== actionId) return
    clearPourTimer()

    set((state) => ({
      pour: null,
      lastAddition: {
        label: action.label,
        amount: action.amount,
        phase: action.phase,
        targetLabel: state.items.find((item) => item.id === action.targetId)?.label || action.targetId,
        unit: action.phase === 'liquid' ? 'ml' : 'g',
        at: new Date().toISOString(),
      },
      items: state.items.map((item) => {
        if (item.id === action.targetId) {
          const props: Record<string, unknown> = { ...item.props }
          const existing = Array.isArray(props.reagentAdditions) ? (props.reagentAdditions as ReagentAddition[]) : []
          const addition: ReagentAddition = { reagent: action.reagent, amount: action.amount, phase: action.phase }
          props.reagentAdditions = [...existing, addition]
          props.contents = action.reagent
          if (action.phase === 'liquid') {
            const capacity = numberProp(props, 'capacity', 250)
            const volume = Math.min(capacity > 0 ? capacity : Number.POSITIVE_INFINITY, numberProp(props, 'volume', 0) + action.amount)
            props.volume = volume
            props.liquidLevel = capacity > 0 ? clampLevel((volume / capacity) * 100) : 0
            props.liquidColor = colorKey(action.color)
          }
          return { ...item, props }
        }
        if (item.id === action.sourceId && item.id !== action.targetId) {
          const props: Record<string, unknown> = { ...item.props }
          const additions = Array.isArray(props.reagentAdditions)
            ? (props.reagentAdditions as ReagentAddition[])
            : []
          props.reagentAdditions = trimReagentAdditions(additions, action.reagent, action.amount, action.phase)
          if (action.phase === 'liquid') {
            const capacity = numberProp(props, 'capacity', 250)
            const volume = Math.max(0, numberProp(props, 'volume', 0) - action.amount)
            props.volume = volume
            props.liquidLevel = capacity > 0 ? clampLevel((volume / capacity) * 100) : 0
            if (volume === 0) props.contents = 'none'
          } else {
            const remainingMass = Math.max(0, numberProp(props, 'solidMass', 0) - action.amount)
            props.solidMass = remainingMass
            if (remainingMass === 0) props.contents = 'none'
          }
          return { ...item, props }
        }
        return item
      }),
    }))
  }

  return {
    id: null,
    name: DEFAULT_NAME,
    subject: 'chemistry',
    items: [],
    connections: [],
    selectedId: null,
    zoom: 1,
    results: null,
    runState: 'ready',
    pendingResult: null,
    runProgress: 0,
    simulationSpeed: 1,
    pour: null,
    lastAddition: null,

    setSubject(subject) {
      clearRunTimer()
      clearPourTimer()
      set({ subject, results: null, pendingResult: null, runState: 'ready', runProgress: 0, pour: null, lastAddition: null })
    },

    setName(name) {
      set({ name })
    },

    newExperiment(subject) {
      clearRunTimer()
      clearPourTimer()
      set({
        id: null,
        name: DEFAULT_NAME,
        subject,
        items: [],
        connections: [],
        selectedId: null,
        zoom: 1,
        results: null,
        pendingResult: null,
        runState: 'ready',
        runProgress: 0,
        simulationSpeed: 1,
        pour: null,
        lastAddition: null,
      })
    },

    loadNeutralisationDemo(name) {
      clearRunTimer()
      clearPourTimer()
      const acidId = createId()
      const baseId = createId()
      set({
        id: null,
        name,
        subject: 'chemistry',
        items: [
          {
            id: acidId,
            typeId: 'beaker',
            label: 'Hydrochloric acid',
            position: { x: 180, y: 210 },
            rotation: 0,
            props: {
              capacity: 250,
              contents: 'hydrochloric-acid',
              volume: 50,
              liquidLevel: 20,
              liquidColor: 'red',
              reagentAdditions: [{ reagent: 'hydrochloric-acid', amount: 50, phase: 'liquid' }],
            },
          },
          {
            id: baseId,
            typeId: 'beaker',
            label: 'Sodium hydroxide',
            position: { x: 440, y: 210 },
            rotation: 0,
            props: {
              capacity: 250,
              contents: 'sodium-hydroxide',
              volume: 50,
              liquidLevel: 20,
              liquidColor: 'purple',
              reagentAdditions: [{ reagent: 'sodium-hydroxide', amount: 50, phase: 'liquid' }],
            },
          },
        ],
        connections: [],
        selectedId: acidId,
        zoom: 1,
        results: null,
        pendingResult: null,
        runState: 'ready',
        runProgress: 0,
        simulationSpeed: 1,
        pour: null,
        lastAddition: null,
      })
    },

    loadExperiment(experiment) {
      clearRunTimer()
      clearPourTimer()
      set({
        id: experiment.id,
        name: experiment.name,
        subject: experiment.subject,
        items: experiment.items,
        connections: experiment.connections,
        selectedId: null,
        zoom: 1,
        results: null,
        pendingResult: null,
        runState: 'ready',
        runProgress: 0,
        pour: null,
        lastAddition: null,
      })
    },

    loadDraft(draft) {
      clearRunTimer()
      clearPourTimer()
      set({
        id: draft.id,
        name: draft.name,
        subject: draft.subject,
        items: draft.items,
        connections: draft.connections,
        selectedId: null,
        zoom: 1,
        results: null,
        pendingResult: null,
        runState: 'ready',
        runProgress: 0,
        pour: null,
        lastAddition: null,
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

    nudgeItem(id, dx, dy) {
      const item = get().items.find((candidate) => candidate.id === id)
      if (!item) return
      get().moveItem(id, {
        x: Math.min(688, Math.max(24, item.position.x + dx)),
        y: Math.min(424, Math.max(24, item.position.y + dy)),
      })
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
        items: state.items.map((item) => {
          if (item.id !== id) return item
          const props: Record<string, unknown> = { ...item.props, [key]: value }
          const capacity = numberProp(props, 'capacity', 0)
          if (key === 'volume' && capacity > 0) {
            props.liquidLevel = clampLevel((numberProp(props, 'volume', 0) / capacity) * 100)
          }
          if (key === 'liquidLevel' && capacity > 0) {
            props.volume = (clampLevel(numberProp(props, 'liquidLevel', 0)) / 100) * capacity
          }
          if (key === 'flameIntensity' && typeof value === 'number') {
            props.flameIntensity = Math.min(2, Math.max(0.2, value))
          }
          return { ...item, props }
        }),
      }))
    },

    removeItem(id) {
      set((state) => ({
        items: state.items.filter((item) => item.id !== id),
        connections: state.connections.filter(
          (connection) => connection.from.itemId !== id && connection.to.itemId !== id,
        ),
        selectedId: state.selectedId === id ? null : state.selectedId,
      }))
    },

    addConnection(from, to, kind = 'wire') {
      if (from.itemId === to.itemId && from.portId === to.portId) return
      set((state) => {
        const duplicate = state.connections.some((connection) =>
          (connection.from.itemId === from.itemId &&
            connection.from.portId === from.portId &&
            connection.to.itemId === to.itemId &&
            connection.to.portId === to.portId) ||
          (connection.to.itemId === from.itemId &&
            connection.to.portId === from.portId &&
            connection.from.itemId === to.itemId &&
            connection.from.portId === to.portId),
        )
        if (duplicate) return state
        return {
          connections: [
            ...state.connections,
            {
              id: createId(),
              from,
              to,
              kind,
            },
          ],
        }
      })
    },

    removeConnection(id) {
      set((state) => ({
        connections: state.connections.filter((connection) => connection.id !== id),
      }))
    },

    selectItem(id) {
      set({ selectedId: id })
    },

    setZoom(zoom) {
      set({ zoom: Math.min(2, Math.max(0.5, zoom)) })
    },

    pourIntoVessel(targetId, reagent, amount, sourceId) {
      const state = get()
      const target = state.items.find((item) => item.id === targetId)
      const info = REAGENTS[reagent]
      if (!target || sourceId === targetId || !info || !VESSELS.has(target.typeId) || !Number.isFinite(amount) || amount <= 0) return

      const accepted =
        info.phase === 'liquid'
          ? Math.min(amount, Math.max(0, numberProp(target.props, 'capacity', 250) - numberProp(target.props, 'volume', 0)))
          : amount
      if (accepted <= 0) return

      const action: PourAction = {
        id: createId(),
        targetId,
        sourceId,
        reagent,
        label: info.label,
        amount: accepted,
        phase: info.phase,
        color: info.color,
        startedAt: Date.now(),
        duration: POUR_DURATION_MS,
      }

      clearPourTimer()
      set({ pour: action, lastAddition: null })
      pourTimer = setTimeout(() => completePour(action.id), action.duration)
    },

    pourSelectedIntoVessel(sourceId, targetId) {
      const source = get().items.find((item) => item.id === sourceId)
      const contents = source?.props.contents
      if (!source || sourceId === targetId || typeof contents !== 'string' || !REAGENTS[contents]) return
      const amount = REAGENTS[contents].phase === 'liquid' ? numberProp(source.props, 'volume', 0) : numberProp(source.props, 'solidMass', 5)
      if (amount <= 0) return
      get().pourIntoVessel(targetId, contents, amount, sourceId)
    },

    completePour,

    toggleBurner(id) {
      set((state) => ({
        items: state.items.map((item) => {
          if (item.id !== id || item.typeId !== 'bunsen-burner') return item
          return { ...item, props: { ...item.props, flame: item.props.flame !== true } }
        }),
      }))
    },

    placeUnderBeaker(burnerId, beakerId) {
      const state = get()
      const burner = state.items.find((item) => item.id === burnerId)
      const beaker =
        state.items.find((item) => item.id === beakerId && VESSELS.has(item.typeId)) ??
        state.items.find((item) => item.typeId === 'beaker')
      if (!burner || burner.typeId !== 'bunsen-burner' || !beaker) return
      set((state) => ({
        items: state.items.map((item) =>
          item.id === burnerId
            ? { ...item, position: { ...beaker.position }, props: { ...item.props, placementY: -0.05 } }
            : item,
        ),
        selectedId: burnerId,
      }))
    },

    setResults(result) {
      clearRunTimer()
      set({ results: result, pendingResult: null, runState: result ? 'completed' : 'ready', runProgress: result ? 1 : 0 })
    },

    startRun(result) {
      clearRunTimer()
      set({ results: null, pendingResult: result, runState: 'running', runProgress: 0 })
      scheduleRunTick()
    },

    pauseRun() {
      if (get().runState !== 'running') return
      clearRunTimer()
      set({ runState: 'paused' })
    },

    resumeRun() {
      const { runState, pendingResult } = get()
      if (runState !== 'paused' || !pendingResult) return
      set({ runState: 'running' })
      scheduleRunTick()
    },

    resetRun() {
      clearRunTimer()
      set({ results: null, pendingResult: null, runState: 'ready', runProgress: 0 })
    },

    setSimulationSpeed(speed) {
      set({ simulationSpeed: speed })
      if (get().runState === 'running') scheduleRunTick()
    },
  }
})
