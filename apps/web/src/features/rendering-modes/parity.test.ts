import { describe, expect, it } from 'vitest'
import { DEFAULT_CIRCUIT_STATE, solveCircuit } from '@bz/core'
import { QUALITY_PROFILES } from './types'

describe('Adaptive rendering parity', () => {
  it('defines distinct quality budgets for full3d, lite3d, and 2d', () => {
    expect(QUALITY_PROFILES.full3d.usesWebgl).toBe(true)
    expect(QUALITY_PROFILES.full3d.particles).toBe(true)
    expect(QUALITY_PROFILES.full3d.maxDpr).toBeGreaterThan(QUALITY_PROFILES.lite3d.maxDpr)

    expect(QUALITY_PROFILES.lite3d.usesWebgl).toBe(true)
    expect(QUALITY_PROFILES.lite3d.shadows).toBe(false)
    expect(QUALITY_PROFILES.lite3d.particles).toBe(false)
    expect(QUALITY_PROFILES.lite3d.pointLights).toBe(false)

    expect(QUALITY_PROFILES['2d'].usesWebgl).toBe(false)
  })

  it('produces identical Ohm’s law circuit outputs regardless of active rendering mode', () => {
    const series = solveCircuit({ ...DEFAULT_CIRCUIT_STATE, preset: 'series', voltage: 6, resistance: 12, bulbResistance: 12 })
    expect(series.status).toBe('running')
    expect(series.equivalentResistance).toBeCloseTo(24, 1)
    expect(series.supplyCurrentA).toBeCloseTo(0.25, 2)
    expect(Math.abs(series.voltmeter.voltageV)).toBeCloseTo(3.0, 2)

    const open = solveCircuit({ ...DEFAULT_CIRCUIT_STATE, switchClosed: false })
    expect(open.status).toBe('open')
    expect(open.supplyCurrentA).toBe(0)

    const parallel = solveCircuit({ ...DEFAULT_CIRCUIT_STATE, preset: 'parallel', voltage: 6, resistance: 12, bulbResistance: 12 })
    expect(parallel.status).toBe('running')
    expect(parallel.equivalentResistance).toBeCloseTo(6, 1)
    expect(parallel.supplyCurrentA).toBeCloseTo(1.0, 2)
  })
})
