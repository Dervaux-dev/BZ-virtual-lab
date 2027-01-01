/**
 * Teaching model of a fractional distillation of two liquids.
 *
 * The numbers are deliberately simple (liquid A boils at 60 °C, liquid B at
 * 100 °C) so students can reason about the result. This is a teaching model,
 * not a reproduction of a specific chemical system.
 */

export interface DistillationHistoryPoint {
  timeS: number
  tempC: number
}

export interface CollectedFraction {
  number: number
  volumeMl: number
  aPercent: number
  bPercent: number
  averageTempC: number
}

export interface DistillationState {
  timeS: number
  /** Heating control, 0 (off) to 10 (maximum). */
  heat: number
  running: boolean
  /** Temperature of the liquid in the distillation flask, °C. */
  flaskTempC: number
  /** Vapour temperature measured in the distillation head, °C. */
  vapourTempC: number
  remainingAMl: number
  remainingBMl: number
  /** Liquid currently in the receiving flask. */
  receiverAMl: number
  receiverBMl: number
  /** Total distillate collected across all receiving flasks. */
  collectedMl: number
  fractions: CollectedFraction[]
  history: DistillationHistoryPoint[]
  lastHistoryS: number
  receiverTempSum: number
  receiverTempCount: number
}

export interface DistillationModel {
  totalVolumeMl: number
  startAPercent: number
  boilingPointAC: number
  boilingPointBC: number
  ambientC: number
  /**
   * Effective relative volatility of the packed column. Higher values mean a
   * better separation, which is what the packing beads provide.
   */
  relativeVolatility: number
  /** Heat level needed before the liquid can boil. */
  minimumBoilingHeat: number
  /** Distillate produced per second at full heat. */
  maxRateMlPerS: number
}

export const DISTILLATION_MODEL: DistillationModel = {
  totalVolumeMl: 100,
  startAPercent: 40,
  boilingPointAC: 60,
  boilingPointBC: 100,
  ambientC: 25,
  relativeVolatility: 12,
  minimumBoilingHeat: 5,
  maxRateMlPerS: 1.4,
}

export function createDistillation(
  overrides: Partial<DistillationModel> = {},
): DistillationState {
  const model = { ...DISTILLATION_MODEL, ...overrides }
  const aMl = (model.totalVolumeMl * model.startAPercent) / 100
  return {
    timeS: 0,
    heat: 0,
    running: false,
    flaskTempC: model.ambientC,
    vapourTempC: model.ambientC,
    remainingAMl: aMl,
    remainingBMl: model.totalVolumeMl - aMl,
    receiverAMl: 0,
    receiverBMl: 0,
    collectedMl: 0,
    fractions: [],
    history: [{ timeS: 0, tempC: model.ambientC }],
    lastHistoryS: 0,
    receiverTempSum: 0,
    receiverTempCount: 0,
  }
}

export function remainingTotalMl(state: DistillationState): number {
  return state.remainingAMl + state.remainingBMl
}

export function receiverTotalMl(state: DistillationState): number {
  return state.receiverAMl + state.receiverBMl
}

export function receiverAPercent(state: DistillationState): number {
  const total = receiverTotalMl(state)
  if (total <= 0) return 0
  return (state.receiverAMl / total) * 100
}

/** Fraction number currently being collected (1 for the first fraction). */
export function currentFractionNumber(state: DistillationState): number {
  return state.fractions.length + 1
}

export function distillationProgress(state: DistillationState): number {
  const total = state.collectedMl + remainingTotalMl(state)
  if (total <= 0) return 0
  return Math.min(1, state.collectedMl / total)
}

export function isDistillationComplete(state: DistillationState): boolean {
  return remainingTotalMl(state) <= 0.25
}

/**
 * Boiling temperature of the liquid still in the flask. As the volatile
 * component leaves, the mixture becomes richer in the high-boiling component
 * and its boiling point rises towards the second boiling point.
 */
export function mixtureBoilingPointC(state: DistillationState): number {
  const total = remainingTotalMl(state)
  if (total <= 0.001) return DISTILLATION_MODEL.boilingPointBC
  const aFraction = state.remainingAMl / total
  return (
    DISTILLATION_MODEL.boilingPointAC +
    (DISTILLATION_MODEL.boilingPointBC - DISTILLATION_MODEL.boilingPointAC) *
      (1 - aFraction)
  )
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * Advance the simulation by `dtSeconds`. The function is pure: it returns a
 * new state and never mutates the previous one.
 */
export function advanceDistillation(
  state: DistillationState,
  dtSeconds: number,
  model: DistillationModel = DISTILLATION_MODEL,
): DistillationState {
  const dt = clamp(dtSeconds, 0, 5)
  if (dt === 0 || !state.running) return state

  const liquid = remainingTotalMl(state)
  if (liquid <= 0.001) {
    const ended = { ...state, running: false, timeS: state.timeS + dt }
    return { ...ended, history: pushHistory(ended) }
  }

  const boiling = mixtureBoilingPointC(state)
  const heatFraction = clamp(state.heat / 10, 0, 1)
  const targetFlask =
    state.heat < model.minimumBoilingHeat
      ? model.ambientC + heatFraction * (boiling - model.ambientC) * 0.75
      : boiling

  const flaskTempC =
    state.flaskTempC + (targetFlask - state.flaskTempC) * clamp((0.5 + heatFraction * 0.6) * dt, 0, 1)

  const hotEnough = state.heat >= model.minimumBoilingHeat && flaskTempC >= boiling - 0.6

  let next: DistillationState = {
    ...state,
    timeS: state.timeS + dt,
    flaskTempC,
  }

  if (hotEnough) {
    const closeness = clamp((flaskTempC - (boiling - 1.5)) / 1.5, 0, 1)
    const rateMlPerS = model.maxRateMlPerS * heatFraction * closeness
    const volume = Math.min(rateMlPerS * dt, liquid)

    const aFraction = state.remainingAMl / liquid
    // Vapour is enriched in the more volatile liquid A by the packing.
    const alpha = model.relativeVolatility
    const yA = (alpha * aFraction) / (1 + (alpha - 1) * aFraction)
    const aMl = volume * yA
    const bMl = volume - aMl

    // The thermometer is in the vapour path, so it reads the temperature of
    // the vapour that is about to condense, not the liquid in the flask.
    const vapourTarget =
      model.boilingPointAC + (model.boilingPointBC - model.boilingPointAC) * (1 - yA)

    next = {
      ...next,
      remainingAMl: Math.max(0, state.remainingAMl - aMl),
      remainingBMl: Math.max(0, state.remainingBMl - bMl),
      receiverAMl: state.receiverAMl + aMl,
      receiverBMl: state.receiverBMl + bMl,
      collectedMl: state.collectedMl + volume,
      receiverTempSum: state.receiverTempSum + vapourTarget * volume,
      receiverTempCount: state.receiverTempCount + volume,
      vapourTempC:
        state.vapourTempC + (vapourTarget - state.vapourTempC) * clamp(1.5 * dt, 0, 1),
    }
  } else {
    next = {
      ...next,
      vapourTempC: state.vapourTempC + (flaskTempC - state.vapourTempC) * clamp(0.4 * dt, 0, 1),
    }
  }

  next = { ...next, history: pushHistory(next) }

  if (remainingTotalMl(next) <= 0.001) {
    next = { ...next, running: false }
  }

  return next
}

function pushHistory(state: DistillationState): DistillationHistoryPoint[] {
  if (state.timeS - state.lastHistoryS < 2) return state.history
  const history = [...state.history, { timeS: state.timeS, tempC: state.vapourTempC }]
  if (history.length > 240) history.shift()
  return history
}

/**
 * Finish collecting the current fraction, record it and swap in a clean
 * receiving flask.
 */
export function changeReceivingFlask(state: DistillationState): DistillationState {
  const volume = receiverTotalMl(state)
  if (volume < 0.5) return state

  const aPercent = receiverAPercent(state)
  const averageTempC =
    state.receiverTempCount > 0 ? state.receiverTempSum / state.receiverTempCount : state.vapourTempC

  const fraction: CollectedFraction = {
    number: currentFractionNumber(state),
    volumeMl: volume,
    aPercent,
    bPercent: 100 - aPercent,
    averageTempC,
  }

  return {
    ...state,
    fractions: [...state.fractions, fraction],
    receiverAMl: 0,
    receiverBMl: 0,
    receiverTempSum: 0,
    receiverTempCount: 0,
  }
}

export function resetDistillation(model: DistillationModel = DISTILLATION_MODEL): DistillationState {
  return createDistillation(model)
}
