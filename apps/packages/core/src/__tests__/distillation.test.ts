import { describe, expect, it } from 'vitest'
import {
  advanceDistillation,
  changeReceivingFlask,
  createDistillation,
  currentFractionNumber,
  distillationProgress,
  isDistillationComplete,
  receiverAPercent,
  receiverTotalMl,
  remainingTotalMl,
  resetDistillation,
} from '../practical'

function run(
  state = createDistillation(),
  { heat = 6, seconds = 60, stepS = 0.5 } = {},
) {
  let next = { ...state, heat, running: true }
  const steps = Math.round(seconds / stepS)
  for (let index = 0; index < steps; index += 1) {
    next = advanceDistillation(next, stepS)
  }
  return next
}

describe('fractional distillation model', () => {
  it('starts with a 40 % / 60 % mixture at room temperature', () => {
    const state = createDistillation()
    expect(state.remainingAMl).toBeCloseTo(40, 5)
    expect(state.remainingBMl).toBeCloseTo(60, 5)
    expect(state.vapourTempC).toBe(25)
    expect(remainingTotalMl(state)).toBeCloseTo(100, 5)
  })

  it('does not distil while the apparatus is paused', () => {
    const state = { ...createDistillation(), heat: 8, running: false }
    const after = advanceDistillation(state, 10)
    expect(after.collectedMl).toBe(0)
    expect(after.receiverAMl).toBe(0)
  })

  it('does not boil below the minimum heat setting', () => {
    const after = run(createDistillation(), { heat: 3, seconds: 120 })
    expect(after.collectedMl).toBe(0)
    expect(after.vapourTempC).toBeLessThan(60)
  })

  it('collects a first fraction rich in the low-boiling liquid', () => {
    let state = run(createDistillation(), { heat: 6, seconds: 40 })
    expect(receiverTotalMl(state)).toBeGreaterThan(10)
    expect(receiverAPercent(state)).toBeGreaterThan(60)
    expect(state.vapourTempC).toBeGreaterThan(55)
    expect(state.vapourTempC).toBeLessThan(85)
  })

  it('raises the thermometer towards the high boiling point as A runs out', () => {
    const state = run(createDistillation(), { heat: 8, seconds: 150 })
    expect(state.collectedMl).toBeGreaterThan(70)
    expect(state.vapourTempC).toBeGreaterThan(75)
    expect(distillationProgress(state)).toBeGreaterThan(0.7)
  })

  it('empties the flask and stops on its own', () => {
    const state = run(createDistillation(), { heat: 10, seconds: 600 })
    expect(isDistillationComplete(state)).toBe(true)
    expect(state.running).toBe(false)
    expect(state.collectedMl).toBeCloseTo(100, 0)
    expect(state.fractions).toHaveLength(0)
  })

  it('records a fraction when the receiving flask is changed', () => {
    const collected = run(createDistillation(), { heat: 7, seconds: 25 })
    const changed = changeReceivingFlask(collected)
    expect(changed.fractions).toHaveLength(1)
    expect(changed.fractions[0].volumeMl).toBeGreaterThan(5)
    expect(changed.fractions[0].aPercent).toBeGreaterThan(60)
    expect(receiverTotalMl(changed)).toBe(0)
    expect(currentFractionNumber(changed)).toBe(2)
    expect(changed.collectedMl).toBeCloseTo(collected.collectedMl, 5)
  })

  it('ignores a flask change before anything has distilled', () => {
    const state = createDistillation()
    expect(changeReceivingFlask(state)).toBe(state)
  })

  it('resets back to the original mixture', () => {
    const state = run(createDistillation(), { heat: 8, seconds: 60 })
    const fresh = resetDistillation()
    expect(state.collectedMl).toBeGreaterThan(0)
    expect(fresh.collectedMl).toBe(0)
    expect(fresh.remainingAMl).toBeCloseTo(40, 5)
  })
})
