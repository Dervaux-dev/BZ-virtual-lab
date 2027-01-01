import { analyzeDcCircuit, physicsEngine } from '../simulation/physics'
import type { DcCircuitAnalysis, DcComponentReading } from '../simulation/physics'
import type { Connection, Experiment, Item, RunResult, Subject } from '../types'

/**
 * Teaching circuit model for the Physics workstation.
 *
 * Two preset topologies built from the same catalogue equipment:
 *  - series:   battery -> switch -> ammeter -> resistor R1 -> bulb L1 -> battery
 *              (voltmeter connected across R1)
 *  - parallel: battery -> switch -> [ammeter -> R1] in parallel with [bulb L1]
 *              (voltmeter connected across the parallel branches)
 *
 * All electrical results come from the shared MNA solver in the physics
 * engine (`analyzeDcCircuit`), so the workstation and the sandbox simulation
 * cannot disagree. The battery is treated as ideal (no internal resistance)
 * and wires as zero resistance, the same assumptions as the engine.
 */

export type CircuitPreset = 'series' | 'parallel'

export interface CircuitModelState {
  preset: CircuitPreset
  /** Battery EMF in volts. */
  voltage: number
  /** Fixed resistor R1 in ohms. */
  resistance: number
  /** Bulb filament resistance in ohms. */
  bulbResistance: number
  /** Rated (nominal) bulb power in watts, used for brightness feedback. */
  bulbWattage: number
  switchClosed: boolean
  supplyOn: boolean
}

export const CIRCUIT_COMPONENT_IDS = {
  battery: 'battery',
  switch: 'switch',
  ammeter: 'ammeter',
  voltmeter: 'voltmeter',
  resistor: 'resistor',
  bulb: 'bulb',
} as const

export type CircuitComponentId = (typeof CIRCUIT_COMPONENT_IDS)[keyof typeof CIRCUIT_COMPONENT_IDS]

export const CIRCUIT_LIMITS = {
  voltage: { min: 1.5, max: 12, step: 0.5 },
  resistance: { min: 2, max: 60, step: 1 },
  bulbResistance: { min: 4, max: 40, step: 1 },
  bulbWattage: { min: 0.5, max: 6, step: 0.5 },
} as const

export const DEFAULT_CIRCUIT_STATE: CircuitModelState = {
  preset: 'series',
  voltage: 6,
  resistance: 12,
  bulbResistance: 12,
  bulbWattage: 1,
  switchClosed: true,
  supplyOn: true,
}

export function clampCircuitState(state: CircuitModelState): CircuitModelState {
  const clamp = (value: number, limit: { min: number; max: number }, fallback: number): number => {
    if (!Number.isFinite(value)) return fallback
    return Math.min(limit.max, Math.max(limit.min, value))
  }
  return {
    preset: state.preset === 'parallel' ? 'parallel' : 'series',
    voltage: clamp(state.voltage, CIRCUIT_LIMITS.voltage, DEFAULT_CIRCUIT_STATE.voltage),
    resistance: clamp(state.resistance, CIRCUIT_LIMITS.resistance, DEFAULT_CIRCUIT_STATE.resistance),
    bulbResistance: clamp(state.bulbResistance, CIRCUIT_LIMITS.bulbResistance, DEFAULT_CIRCUIT_STATE.bulbResistance),
    bulbWattage: clamp(state.bulbWattage, CIRCUIT_LIMITS.bulbWattage, DEFAULT_CIRCUIT_STATE.bulbWattage),
    switchClosed: state.switchClosed !== false,
    supplyOn: state.supplyOn !== false,
  }
}

function makeItem(id: string, typeId: string, label: string, props: Record<string, unknown>): Item {
  return {
    id,
    typeId,
    label,
    position: { x: 0, y: 0 },
    rotation: 0,
    props,
  }
}

function wire(id: string, from: [string, string], to: [string, string]): Connection {
  return {
    id,
    from: { itemId: from[0], portId: from[1] },
    to: { itemId: to[0], portId: to[1] },
    kind: 'wire',
  }
}

/** Build the bench experiment that the physics engine will solve. */
export function buildCircuitExperiment(state: CircuitModelState): Experiment {
  const safe = clampCircuitState(state)
  const now = new Date().toISOString()
  const ammeterResistance = 0.01
  const voltmeterResistance = 1_000_000

  const items: Item[] = [
    makeItem(CIRCUIT_COMPONENT_IDS.battery, 'battery', 'Battery', {
      voltage: safe.voltage,
      enabled: safe.supplyOn,
    }),
    makeItem(CIRCUIT_COMPONENT_IDS.switch, 'switch', 'Switch', { closed: safe.switchClosed }),
    makeItem(CIRCUIT_COMPONENT_IDS.ammeter, 'ammeter', 'Ammeter', { internalResistance: ammeterResistance }),
    makeItem(CIRCUIT_COMPONENT_IDS.voltmeter, 'voltmeter', 'Voltmeter', {
      internalResistance: voltmeterResistance,
    }),
    makeItem(CIRCUIT_COMPONENT_IDS.resistor, 'resistor', 'Resistor R1', { resistance: safe.resistance, tolerance: 5 }),
    makeItem(CIRCUIT_COMPONENT_IDS.bulb, 'bulb', 'Bulb L1', {
      resistance: safe.bulbResistance,
      wattage: safe.bulbWattage,
    }),
  ]

  const connections: Connection[] =
    safe.preset === 'series'
      ? [
          wire('w-1', ['battery', '+'], ['switch', 'left']),
          wire('w-2', ['switch', 'right'], ['ammeter', 'left']),
          wire('w-3', ['ammeter', 'right'], ['resistor', 'left']),
          wire('w-4', ['resistor', 'right'], ['bulb', 'left']),
          wire('w-5', ['bulb', 'right'], ['battery', '-']),
          wire('w-v1', ['voltmeter', 'left'], ['resistor', 'left']),
          wire('w-v2', ['voltmeter', 'right'], ['resistor', 'right']),
        ]
      : [
          wire('p-1', ['battery', '+'], ['switch', 'left']),
          // switch.right is junction A; battery '-' is junction B.
          wire('p-2', ['switch', 'right'], ['ammeter', 'left']),
          wire('p-3', ['ammeter', 'right'], ['resistor', 'left']),
          wire('p-4', ['resistor', 'right'], ['battery', '-']),
          wire('p-5', ['switch', 'right'], ['bulb', 'left']),
          wire('p-6', ['bulb', 'right'], ['battery', '-']),
          wire('p-v1', ['voltmeter', 'left'], ['switch', 'right']),
          wire('p-v2', ['voltmeter', 'right'], ['battery', '-']),
        ]

  return {
    id: 'circuit-workstation',
    ownerId: 'local',
    name: safe.preset === 'series' ? 'Series circuit' : 'Parallel circuit',
    subject: 'physics' as Subject,
    items,
    connections,
    createdAt: now,
    updatedAt: now,
  }
}

export type CircuitStatus = 'off' | 'open' | 'short' | 'running'

export interface CircuitSolution {
  state: CircuitModelState
  experiment: Experiment
  /** Output of the shared physics engine for this experiment. */
  run: RunResult
  analysis: DcCircuitAnalysis
  status: CircuitStatus
  resistor: DcComponentReading
  bulb: DcComponentReading
  ammeter: DcComponentReading
  voltmeter: DcComponentReading
  /** Current delivered by the battery (A); 0 when no current flows. */
  supplyCurrentA: number
  /** Effective resistance seen by the battery (ohm); null when no current flows. */
  equivalentResistance: number | null
  /** Bulb power as a fraction of its rated power, clamped to 0..1 for visuals. */
  bulbBrightness: number
  /** Unclamped power / rated power ratio; > 1 means the bulb is over-driven. */
  bulbLoadRatio: number
  bulbOverloaded: boolean
}

const ZERO: DcComponentReading = { currentA: 0, voltageV: 0, powerW: 0 }

/** Solve the workstation circuit with the shared physics engine. */
export function solveCircuit(state: CircuitModelState): CircuitSolution {
  const safe = clampCircuitState(state)
  const experiment = buildCircuitExperiment(safe)
  const run = physicsEngine.run(experiment, {})
  const analysis = analyzeDcCircuit(experiment)
  const reading = (id: string): DcComponentReading => analysis.readings[id] ?? ZERO

  let status: CircuitStatus
  if (!safe.supplyOn) status = 'off'
  else if (analysis.shortCircuit) status = 'short'
  else if (analysis.openCircuit) status = 'open'
  else status = 'running'

  const bulb = reading(CIRCUIT_COMPONENT_IDS.bulb)
  const bulbLoadRatio =
    status === 'running' && safe.bulbWattage > 0 ? Math.abs(bulb.powerW) / safe.bulbWattage : 0

  return {
    state: safe,
    experiment,
    run,
    analysis,
    status,
    resistor: reading(CIRCUIT_COMPONENT_IDS.resistor),
    bulb,
    ammeter: reading(CIRCUIT_COMPONENT_IDS.ammeter),
    voltmeter: reading(CIRCUIT_COMPONENT_IDS.voltmeter),
    supplyCurrentA: status === 'running' ? analysis.supplyCurrentA : 0,
    equivalentResistance: status === 'running' ? analysis.equivalentResistance : null,
    bulbBrightness: Math.min(1, Math.max(0, bulbLoadRatio)),
    bulbLoadRatio,
    bulbOverloaded: status === 'running' && bulbLoadRatio > 1.05,
  }
}

/** Standard resistor colour bands for a value in ohms (4-band code). */
export function resistorBandColors(ohms: number): string[] {
  const palette: Record<number, string> = {
    0: '#0f172a',
    1: '#7c3aed',
    2: '#dc2626',
    3: '#ea580c',
    4: '#eab308',
    5: '#16a34a',
    6: '#2563eb',
    7: '#7c3aed',
    8: '#6b7280',
    9: '#f8fafc',
  }
  const value = Math.max(1, Math.min(99_000_000, Math.round(Number.isFinite(ohms) ? ohms : 1)))
  let mantissa = value
  let exponent = 0
  while (mantissa >= 100 && exponent < 9) {
    mantissa = Math.round(mantissa / 10)
    exponent += 1
  }
  // Rounding 99 -> 100 means the next decade.
  if (mantissa >= 100) {
    mantissa = 10
    exponent += 1
  }
  const first = Math.floor(mantissa / 10) % 10
  const second = mantissa % 10
  return [
    palette[first] ?? palette[0],
    palette[second] ?? palette[0],
    palette[Math.min(9, exponent)] ?? palette[0],
    '#d4af37',
  ]
}
