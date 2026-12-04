import { describe, expect, it } from 'vitest'
import {
  calculateAcceleration,
  calculateNeutralisationPh,
  calculateOhmsLaw,
  calculatePendulumPeriod,
  calculateSpringPeriod,
  calculateThinLens,
  clamp,
} from '../simulation'

describe('Physics formulas against known correct values', () => {
  it('calculates pendulum period and frequency correctly (T = 2π√(L/g))', () => {
    // L = 1m, g = 9.81 m/s^2 -> T = 2 * pi * sqrt(1 / 9.81) = 2.006409...
    const { period, frequency } = calculatePendulumPeriod(1, 9.81)
    expect(period).toBeCloseTo(2.006, 3)
    expect(frequency).toBeCloseTo(0.498, 3)

    // L = 0.25m, g = 9.81 -> T = 2 * pi * sqrt(0.25 / 9.81) = 1.0032...
    const half = calculatePendulumPeriod(0.25, 9.81)
    expect(half.period).toBeCloseTo(1.003, 3)
  })

  it('calculates spring period correctly (T = 2π√(m/k))', () => {
    // m = 0.5kg, k = 20 N/m -> T = 2 * pi * sqrt(0.5 / 20) = 2 * pi * sqrt(0.025) = 0.9934588...
    const period = calculateSpringPeriod(0.5, 20)
    expect(period).toBeCloseTo(0.993, 3)

    // m = 2kg, k = 50 N/m -> T = 2 * pi * sqrt(2/50) = 2 * pi * 0.2 = 1.2566...
    const period2 = calculateSpringPeriod(2, 50)
    expect(period2).toBeCloseTo(1.257, 3)
  })

  it('calculates Newton second law acceleration (a = F/m)', () => {
    expect(calculateAcceleration(10, 2)).toBe(5)
    expect(calculateAcceleration(25, 5)).toBe(5)
    expect(calculateAcceleration(0, 10)).toBe(0)
  })

  it('calculates thin-lens equation correctly (1/f = 1/do + 1/di)', () => {
    // f = 20 cm, do = 50 cm
    // 1/di = 1/20 - 1/50 = 3/100 -> di = 100/3 = 33.333... cm
    // m = -di / do = -33.333 / 50 = -0.6666...
    const result = calculateThinLens(20, 50)
    expect(result).not.toBeNull()
    expect(result!.imageDistance).toBeCloseTo(33.33, 2)
    expect(result!.magnification).toBeCloseTo(-0.67, 2)

    // Object exactly at focal length: no real image formed
    const atFocal = calculateThinLens(20, 20)
    expect(atFocal).toBeNull()
  })

  it('calculates Ohm law and electrical power (I = V/R, P = V*I)', () => {
    // V = 9V, R = 100 ohm -> I = 0.09 A, P = 9 * 0.09 = 0.81 W
    const result = calculateOhmsLaw(9, 100)
    expect(result.current).toBeCloseTo(0.09, 4)
    expect(result.power).toBeCloseTo(0.81, 4)

    // V = 12V, R = 4 ohm -> I = 3A, P = 36W
    const result2 = calculateOhmsLaw(12, 4)
    expect(result2.current).toBe(3)
    expect(result2.power).toBe(36)
  })
})

describe('Chemistry formulas against known correct values', () => {
  it('clamps values correctly within [min, max]', () => {
    expect(clamp(-5, 0, 14)).toBe(0)
    expect(clamp(20, 0, 14)).toBe(14)
    expect(clamp(7, 0, 14)).toBe(7)
  })

  it('calculates neutralisation pH correctly', () => {
    // Equal volumes of strong acid and strong base -> neutral pH 7
    expect(calculateNeutralisationPh(50, 50)).toBe(7)

    // Acid excess: 60ml acid, 40ml base -> total 100, excess 20, ratio = 0.2
    // pH = -log10(0.2) = 0.69897...
    const acidExcess = calculateNeutralisationPh(60, 40)
    expect(acidExcess).toBeCloseTo(0.70, 2)

    // Base excess: 40ml acid, 60ml base -> total 100, excess 20, ratio = 0.2
    // pH = 14 + log10(0.2) = 14 - 0.69897 = 13.301...
    const baseExcess = calculateNeutralisationPh(40, 60)
    expect(baseExcess).toBeCloseTo(13.30, 2)
  })
})
