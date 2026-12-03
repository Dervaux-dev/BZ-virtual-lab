import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemType } from '../lib/types'
import type { RunResult } from '../simulation/types'
import { useExperiment } from './experiment'

const beakerType: ItemType = {
  id: 'beaker',
  subject: 'chemistry',
  category: 'glassware',
  nameKey: 'items.beaker',
  icon: 'beaker',
  size: { width: 70, height: 80 },
  defaultProps: { capacity: 200, contents: 'none', volume: 0, liquidLevel: 0, liquidColor: 'clear' },
  propertySchema: [],
}

const burnerType: ItemType = {
  id: 'bunsen-burner',
  subject: 'chemistry',
  category: 'equipment',
  nameKey: 'items.bunsenBurner',
  icon: 'burner',
  size: { width: 60, height: 70 },
  defaultProps: { flame: false, temperature: 400, flameIntensity: 1, placementY: 0.35 },
  propertySchema: [],
}

const result: RunResult = {
  experimentId: 'test',
  subject: 'chemistry',
  status: 'completed',
  startedAt: new Date().toISOString(),
  finishedAt: new Date().toISOString(),
  readings: [],
  log: [],
  charts: [],
}

describe('experiment lab actions', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useExperiment.getState().newExperiment('chemistry')
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('records a poured liquid and updates beaker volume and level', () => {
    useExperiment.getState().addItem(beakerType, { x: 100, y: 100 })
    const beakerId = useExperiment.getState().items[0].id

    useExperiment.getState().pourIntoVessel(beakerId, 'hydrochloric-acid', 50)
    expect(useExperiment.getState().pour?.amount).toBe(50)

    vi.advanceTimersByTime(1800)

    const beaker = useExperiment.getState().items[0]
    expect(beaker.props.volume).toBe(50)
    expect(beaker.props.liquidLevel).toBe(25)
    expect(beaker.props.liquidColor).toBe('red')
    expect(beaker.props.reagentAdditions).toEqual([
      { reagent: 'hydrochloric-acid', amount: 50, phase: 'liquid' },
    ])
    expect(useExperiment.getState().lastAddition?.amount).toBe(50)
    expect(useExperiment.getState().pour).toBeNull()
  })

  it('positions a burner under a beaker and toggles its flame', () => {
    useExperiment.getState().addItem(beakerType, { x: 200, y: 120 })
    const beakerId = useExperiment.getState().items[0].id
    useExperiment.getState().addItem(burnerType, { x: 400, y: 300 })
    const burnerId = useExperiment.getState().items[1].id

    useExperiment.getState().placeUnderBeaker(burnerId, beakerId)
    const burner = useExperiment.getState().items[1]
    expect(burner.position).toEqual({ x: 200, y: 120 })
    expect(burner.props.placementY).toBe(-0.05)

    useExperiment.getState().toggleBurner(burnerId)
    expect(useExperiment.getState().items[1].props.flame).toBe(true)
  })

  it('advances, pauses and accelerates reaction playback', () => {
    useExperiment.getState().startRun(result)
    vi.advanceTimersByTime(240)
    expect(useExperiment.getState().runProgress).toBeCloseTo(0.1)

    useExperiment.getState().pauseRun()
    const pausedProgress = useExperiment.getState().runProgress
    vi.advanceTimersByTime(1000)
    expect(useExperiment.getState().runProgress).toBe(pausedProgress)

    useExperiment.getState().resumeRun()
    useExperiment.getState().setSimulationSpeed(5)
    vi.advanceTimersByTime(80)
    expect(useExperiment.getState().runProgress).toBeGreaterThan(pausedProgress)

    vi.advanceTimersByTime(2400)
    expect(useExperiment.getState().runState).toBe('completed')
    expect(useExperiment.getState().results).toEqual(result)
  })

  it('keeps unpoured liquid in the source when the target vessel is almost full', () => {
    useExperiment.getState().addItem(beakerType, { x: 100, y: 100 })
    const sourceId = useExperiment.getState().items[0].id
    useExperiment.getState().updateItemProp(sourceId, 'contents', 'hydrochloric-acid')
    useExperiment.getState().updateItemProp(sourceId, 'volume', 80)

    useExperiment.getState().addItem(beakerType, { x: 300, y: 100 })
    const targetId = useExperiment.getState().items[1].id
    useExperiment.getState().updateItemProp(targetId, 'volume', 190)
    useExperiment.getState().pourSelectedIntoVessel(sourceId, targetId)

    const pour = useExperiment.getState().pour
    expect(pour?.amount).toBe(10)
    if (!pour) throw new Error('Expected a pour action')
    useExperiment.getState().completePour(pour.id)

    const [source, target] = useExperiment.getState().items
    expect(source.props.volume).toBe(70)
    expect(source.props.liquidLevel).toBe(35)
    expect(source.props.contents).toBe('hydrochloric-acid')
    expect(target.props.volume).toBe(200)
  })
})
