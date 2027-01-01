import { describe, expect, it } from 'vitest'
import {
  analyzeDcCircuit,
  buildCircuitExperiment,
  DEFAULT_CIRCUIT_STATE,
  physicsEngine,
  resistorBandColors,
  solveCircuit,
  type CircuitModelState,
} from '../index'

const seriesState: CircuitModelState = { ...DEFAULT_CIRCUIT_STATE, preset: 'series' }
const parallelState: CircuitModelState = { ...DEFAULT_CIRCUIT_STATE, preset: 'parallel' }

describe('circuit workstation model', () => {
  it('solves the series preset with the shared MNA solver', () => {
    const solution = solveCircuit(seriesState)
    expect(solution.status).toBe('running')

    const ammeterR = 0.01
    const parallelResistance = 1 / (1 / seriesState.resistance + 1 / 1_000_000)
    const totalR = parallelResistance + seriesState.bulbResistance + ammeterR
    const loopCurrent = seriesState.voltage / totalR

    expect(solution.supplyCurrentA).toBeCloseTo(loopCurrent, 6)
    expect(solution.ammeter.currentA).toBeCloseTo(loopCurrent, 6)
    expect(solution.bulb.currentA).toBeCloseTo(loopCurrent, 6)

    // KVL around the loop: the three drops add up to the battery EMF.
    const dropSum = solution.resistor.voltageV + solution.bulb.voltageV + solution.ammeter.voltageV
    expect(dropSum).toBeCloseTo(seriesState.voltage, 5)

    // The voltmeter is across R1, so it reads the resistor's voltage drop.
    expect(solution.voltmeter.voltageV).toBeCloseTo(solution.resistor.voltageV, 5)

    // Series current is the same everywhere, so the two loads share the EMF
    // in proportion to their resistance (here both are 12 ohm).
    expect(solution.bulb.voltageV).toBeCloseTo(solution.resistor.voltageV, 2)

    const expectedPower = loopCurrent * loopCurrent * seriesState.bulbResistance
    expect(solution.bulb.powerW).toBeCloseTo(expectedPower, 5)
    expect(solution.bulbBrightness).toBeCloseTo(expectedPower / seriesState.bulbWattage, 4)
    expect(solution.bulbOverloaded).toBe(false)
    expect(solution.equivalentResistance).toBeCloseTo(seriesState.voltage / loopCurrent, 4)
  })

  it('solves the parallel preset: both branches see the supply voltage', () => {
    const solution = solveCircuit(parallelState)
    expect(solution.status).toBe('running')

    const branchResistorCurrent = parallelState.voltage / (parallelState.resistance + 0.01)
    const branchBulbCurrent = parallelState.voltage / parallelState.bulbResistance
    const voltmeterCurrent = parallelState.voltage / 1_000_000
    const expectedSupply = branchResistorCurrent + branchBulbCurrent + voltmeterCurrent

    expect(solution.ammeter.currentA).toBeCloseTo(branchResistorCurrent, 6)
    expect(solution.bulb.currentA).toBeCloseTo(branchBulbCurrent, 6)
    expect(solution.supplyCurrentA).toBeCloseTo(expectedSupply, 6)
    expect(solution.bulb.voltageV).toBeCloseTo(parallelState.voltage, 5)
    expect(solution.voltmeter.voltageV).toBeCloseTo(parallelState.voltage, 4)

    // Parallel draws more current than the series loop for the same battery.
    const seriesSupply = solveCircuit(seriesState).supplyCurrentA
    expect(solution.supplyCurrentA).toBeGreaterThan(seriesSupply)

    // Effective resistance is the parallel combination.
    const expectedEquivalent = 1 / (1 / parallelState.resistance + 1 / parallelState.bulbResistance + 1 / 1_000_000)
    expect(solution.equivalentResistance ?? 0).toBeCloseTo(expectedEquivalent, 1)
    expect(solution.bulbOverloaded).toBe(true)
    expect(solution.bulbBrightness).toBe(1)
  })

  it('reports an open circuit when the switch is open', () => {
    const solution = solveCircuit({ ...seriesState, switchClosed: false })
    expect(solution.status).toBe('open')
    expect(solution.supplyCurrentA).toBe(0)
    expect(solution.bulb.powerW).toBe(0)
    expect(solution.bulbBrightness).toBe(0)
    expect(solution.equivalentResistance).toBeNull()
    expect(solution.run.log.some((entry) => entry.message.includes('Open circuit'))).toBe(true)
  })

  it('reports the supply as off when the battery is disabled', () => {
    const solution = solveCircuit({ ...parallelState, supplyOn: false })
    expect(solution.status).toBe('off')
    expect(solution.supplyCurrentA).toBe(0)
    expect(solution.bulbBrightness).toBe(0)
    expect(solution.run.log.some((entry) => entry.message.includes('switched off'))).toBe(true)
  })

  it('clamps inputs and keeps the experiment consistent with the physics engine', () => {
    const wild: CircuitModelState = {
      ...seriesState,
      voltage: 999,
      resistance: -5,
      bulbResistance: 0,
      bulbWattage: Number.NaN,
    }
    const solution = solveCircuit(wild)
    expect(solution.state.voltage).toBe(12)
    expect(solution.state.resistance).toBe(2)
    expect(solution.state.bulbResistance).toBe(4)
    expect(solution.state.bulbWattage).toBe(DEFAULT_CIRCUIT_STATE.bulbWattage)

    const experiment = buildCircuitExperiment(solution.state)
    const run = physicsEngine.run(experiment, {})
    const analysis = analyzeDcCircuit(experiment)
    expect(run.status).toBe('completed')
    expect(analysis.readings.bulb.currentA).toBeCloseTo(solution.bulb.currentA, 9)
    expect(run.readings.some((reading) => reading.label === 'Bulb L1 current' && reading.unit === 'mA')).toBe(true)
    expect(run.readings.some((reading) => reading.label === 'Supply current' && reading.unit === 'mA')).toBe(true)
  })

  it('encodes resistor values as four colour bands', () => {
    expect(resistorBandColors(12)).toEqual(['#7c3aed', '#dc2626', '#0f172a', '#d4af37'])
    expect(resistorBandColors(100)).toEqual(['#7c3aed', '#0f172a', '#7c3aed', '#d4af37'])
    expect(resistorBandColors(4700)).toEqual(['#eab308', '#7c3aed', '#dc2626', '#d4af37'])
  })
})
