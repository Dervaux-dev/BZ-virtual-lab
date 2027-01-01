import { describe, expect, it } from 'vitest'
import { chooseModeFromSignals } from './detectDevice'

const base = {
  webgl2: true,
  softwareRenderer: false,
  deviceMemoryGb: 8,
  hardwareConcurrency: 8,
  saveData: false,
  coarsePointer: false,
  smallScreen: false,
  medianFrameMs: 8,
}

describe('chooseModeFromSignals', () => {
  it('locks to 2d when WebGL 2 is unavailable', () => {
    const result = chooseModeFromSignals({ ...base, webgl2: false })
    expect(result.supportedModes).toEqual(['2d'])
    expect(result.recommendedMode).toBe('2d')
  })

  it('locks to 2d when a software renderer is detected', () => {
    const result = chooseModeFromSignals({ ...base, softwareRenderer: true })
    expect(result.supportedModes).toEqual(['2d'])
    expect(result.recommendedMode).toBe('2d')
  })

  it('recommends full3d for capable desktop hardware', () => {
    const result = chooseModeFromSignals(base)
    expect(result.supportedModes).toEqual(['full3d', 'lite3d', '2d'])
    expect(result.recommendedMode).toBe('full3d')
  })

  it('recommends lite3d for low-RAM Android devices (2 GB)', () => {
    const result = chooseModeFromSignals({
      ...base,
      deviceMemoryGb: 2,
      hardwareConcurrency: 4,
      coarsePointer: true,
      smallScreen: true,
      medianFrameMs: null,
    })
    expect(result.supportedModes).toEqual(['full3d', 'lite3d', '2d'])
    expect(result.recommendedMode).toBe('lite3d')
  })

  it('recommends lite3d when save-data is enabled', () => {
    const result = chooseModeFromSignals({ ...base, saveData: true })
    expect(result.recommendedMode).toBe('lite3d')
  })

  it('recommends lite3d when benchmark timing is moderate (22-50 ms)', () => {
    const result = chooseModeFromSignals({ ...base, medianFrameMs: 30 })
    expect(result.recommendedMode).toBe('lite3d')
  })

  it('recommends 2d when benchmark timing is very slow (> 50 ms)', () => {
    const result = chooseModeFromSignals({ ...base, medianFrameMs: 75 })
    expect(result.recommendedMode).toBe('2d')
  })
})
