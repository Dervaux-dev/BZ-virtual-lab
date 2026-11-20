import type { Experiment, Item, RunChart, RunLogEntry, RunReading, RunResult, SimulationEngine } from '../types'

function numberProp(item: Item, key: string, fallback: number): number {
  const value = item.props[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function labelOf(item: Item): string {
  return item.label.trim() || item.typeId.replace(/-/g, ' ')
}

function result(experiment: Experiment, status: RunResult['status']) {
  return {
    experimentId: experiment.id || 'unsaved',
    subject: experiment.subject,
    status,
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
  }
}

// Pure formula helpers
export function calculatePendulumPeriod(length: number, gravity: number = 9.81): { period: number; frequency: number } {
  const period = 2 * Math.PI * Math.sqrt(length / gravity)
  const frequency = 1 / period
  return { period, frequency }
}

export function calculateSpringPeriod(mass: number, constant: number): number {
  return 2 * Math.PI * Math.sqrt(mass / constant)
}

export function calculateAcceleration(force: number, mass: number): number {
  return force / mass
}

export function calculateThinLens(focalLength: number, objectDistance: number): { imageDistance: number; magnification: number } | null {
  const denominator = 1 / focalLength - 1 / objectDistance
  if (Math.abs(denominator) < 1e-9) return null
  const imageDistance = 1 / denominator
  const magnification = -imageDistance / objectDistance
  return { imageDistance, magnification }
}

export function calculateOhmsLaw(voltage: number, resistance: number): { current: number; power: number } {
  const current = voltage / resistance
  const power = voltage * current
  return { current, power }
}

export const physicsEngine: SimulationEngine = {
  supports: (subject) => subject === 'physics',

  run(experiment, _types): RunResult {
    const log: RunLogEntry[] = []
    const readings: RunReading[] = []
    const charts: RunChart[] = []
    const at = (): string => new Date().toISOString()

    if (experiment.items.length === 0) {
      return {
        ...result(experiment, 'failed'),
        readings,
        charts,
        log: [{ at: at(), level: 'error', message: 'Add equipment to the bench before running.' }],
      }
    }

    let pendulumChart: RunChart | null = null

    for (const item of experiment.items) {
      const name = labelOf(item)

      switch (item.typeId) {
        case 'pendulum': {
          const length = numberProp(item, 'length', 1)
          const gravity = numberProp(item, 'gravity', 9.81)
          const { period, frequency } = calculatePendulumPeriod(length, gravity)
          readings.push({ label: `${name} period`, value: period.toFixed(3), unit: 's' })
          readings.push({ label: `${name} frequency`, value: frequency.toFixed(3), unit: 'Hz' })
          log.push({
            at: at(),
            level: 'info',
            message: `Pendulum period T = 2π√(L/g) = ${period.toFixed(3)} s for L = ${length} m.`,
          })

          const lengths = [0.25, 0.5, 1, 1.5, 2]
          pendulumChart = {
            title: 'Period against length',
            type: 'line',
            labels: lengths.map((value) => `${value} m`),
            series: [
              {
                label: 'Period (s)',
                data: lengths.map((value) => Number(calculatePendulumPeriod(value, gravity).period.toFixed(3))),
              },
            ],
          }
          break
        }
        case 'spring': {
          const springConstant = numberProp(item, 'constant', 20)
          const mass = numberProp(item, 'mass', 0.5)
          const period = calculateSpringPeriod(mass, springConstant)
          readings.push({ label: `${name} period`, value: period.toFixed(3), unit: 's' })
          log.push({
            at: at(),
            level: 'info',
            message: `Spring period T = 2π√(m/k) = ${period.toFixed(3)} s.`,
          })
          break
        }
        case 'ball': {
          const mass = numberProp(item, 'mass', 1)
          const force = numberProp(item, 'force', 10)
          const acceleration = calculateAcceleration(force, mass)
          readings.push({ label: `${name} acceleration`, value: acceleration.toFixed(2), unit: 'm/s2' })
          log.push({
            at: at(),
            level: 'info',
            message: `Ball acceleration a = F/m = ${acceleration.toFixed(2)} m/s2.`,
          })
          break
        }
        case 'lens': {
          const focalLength = numberProp(item, 'focalLength', 20)
          const objectDistance = numberProp(item, 'objectDistance', 50)
          const lensCalc = calculateThinLens(focalLength, objectDistance)

          if (!lensCalc) {
            log.push({
              at: at(),
              level: 'warn',
              message: `${name}: object is at the focal point, so no real image forms.`,
            })
            break
          }

          readings.push({ label: `${name} image distance`, value: lensCalc.imageDistance.toFixed(2), unit: 'cm' })
          readings.push({ label: `${name} magnification`, value: lensCalc.magnification.toFixed(2), unit: 'x' })
          log.push({
            at: at(),
            level: 'info',
            message: `Thin lens: 1/f = 1/do + 1/di gives di = ${lensCalc.imageDistance.toFixed(2)} cm.`,
          })
          break
        }
        default:
          break
      }
    }

    const battery = experiment.items.find((item) => item.typeId === 'battery')
    const resistor = experiment.items.find((item) => item.typeId === 'resistor')

    if (battery && resistor) {
      const voltage = numberProp(battery, 'voltage', 9)
      const resistance = numberProp(resistor, 'resistance', 100)
      if (resistance > 0) {
        const { current, power } = calculateOhmsLaw(voltage, resistance)
        readings.push({ label: 'Current', value: (current * 1000).toFixed(2), unit: 'mA' })
        readings.push({ label: 'Power', value: power.toFixed(3), unit: 'W' })
        log.push({
          at: at(),
          level: 'info',
          message: `Ohm's law: I = V/R = ${voltage} V / ${resistance} Ω = ${(current * 1000).toFixed(2)} mA.`,
        })
      }
    }

    if (pendulumChart) charts.push(pendulumChart)

    if (readings.length === 0) {
      log.push({ at: at(), level: 'warn', message: 'No supported equipment was found on the bench.' })
    }

    return { ...result(experiment, 'completed'), readings, log, charts }
  },
}
