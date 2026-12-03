import type { Connection, Experiment, Item, RunChart, RunLogEntry, RunReading, RunResult, SimulationEngine } from '../types'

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

function solveLinear(matrix: number[][], rhs: number[]): number[] | null {
  const size = rhs.length
  const augmented = matrix.map((row, index) => [...row, rhs[index]])

  for (let column = 0; column < size; column += 1) {
    let pivot = column
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(augmented[row][column]) > Math.abs(augmented[pivot][column])) pivot = row
    }
    if (Math.abs(augmented[pivot][column]) < 1e-10) return null
    if (pivot !== column) [augmented[pivot], augmented[column]] = [augmented[column], augmented[pivot]]

    const divisor = augmented[column][column]
    for (let entry = column; entry <= size; entry += 1) augmented[column][entry] /= divisor
    for (let row = 0; row < size; row += 1) {
      if (row === column) continue
      const factor = augmented[row][column]
      if (Math.abs(factor) < 1e-12) continue
      for (let entry = column; entry <= size; entry += 1) augmented[row][entry] -= factor * augmented[column][entry]
    }
  }
  return augmented.map((row) => row[size])
}

function endpointNode(itemId: string, portId: string): string {
  return `${itemId}:${portId}`
}

function solveDcCircuit(experiment: Experiment): {
  voltages: Map<string, number>
  currents: Map<string, number>
  equivalentResistance: number | null
  openCircuit: boolean
  shortCircuit: boolean
  sourceCount: number
} {
  const parents = new Map<string, string>()
  const find = (node: string): string => {
    if (!parents.has(node)) parents.set(node, node)
    const parent = parents.get(node)!
    if (parent !== node) parents.set(node, find(parent))
    return parents.get(node)!
  }
  const union = (a: string, b: string): void => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parents.set(rb, ra)
  }

  for (const connection of experiment.connections as Connection[]) {
    union(endpointNode(connection.from.itemId, connection.from.portId), endpointNode(connection.to.itemId, connection.to.portId))
  }

  const sources = experiment.items.filter((item) => item.typeId === 'battery' || item.typeId === 'dc-supply')
  const netNodes = new Set<string>()
  for (const connection of experiment.connections as Connection[]) {
    netNodes.add(find(endpointNode(connection.from.itemId, connection.from.portId)))
    netNodes.add(find(endpointNode(connection.to.itemId, connection.to.portId)))
  }
  for (const source of sources) {
    netNodes.add(find(endpointNode(source.id, '+')))
    netNodes.add(find(endpointNode(source.id, '-')))
  }

  const battery = sources.find((item) => item.props.enabled !== false)
  if (!battery || !battery.id) {
    return { voltages: new Map(), currents: new Map(), equivalentResistance: null, openCircuit: true, shortCircuit: false, sourceCount: 0 }
  }

  const negativeNet = find(endpointNode(battery.id, '-'))
  const nodeList = Array.from(netNodes).filter((node) => node !== negativeNet)
  const nodeIndex = new Map(nodeList.map((node, index) => [node, index]))
  const size = nodeList.length + sources.filter((item) => item.props.enabled !== false).length
  if (size === 0) {
    return { voltages: new Map(), currents: new Map(), equivalentResistance: null, openCircuit: true, shortCircuit: false, sourceCount: 0 }
  }

  const matrix = Array.from({ length: size }, () => Array(size).fill(0))
  const rhs = Array(size).fill(0)
  const currents = new Map<string, number>()
  let shortCircuit = false

  for (const item of experiment.items) {
    if (item.typeId === 'battery' || item.typeId === 'dc-supply') continue
    if (item.typeId === 'switch' && item.props.closed !== true) continue

    let resistance = 1
    if (item.typeId === 'resistor' || item.typeId === 'bulb') {
      resistance = numberProp(item, 'resistance', item.typeId === 'bulb' ? 240 : 100)
    } else if (item.typeId === 'ammeter') {
      resistance = numberProp(item, 'internalResistance', 0.01)
    } else if (item.typeId === 'voltmeter') {
      resistance = numberProp(item, 'internalResistance', 1000000)
    } else {
      resistance = 1
    }
    if (!Number.isFinite(resistance) || resistance <= 0) {
      shortCircuit = true
      resistance = 0.001
    }
    const conductance = 1 / resistance
    const left = find(endpointNode(item.id, 'left'))
    const right = find(endpointNode(item.id, 'right'))
    const li = nodeIndex.get(left)
    const ri = nodeIndex.get(right)
    if (li !== undefined) matrix[li][li] += conductance
    if (ri !== undefined) matrix[ri][ri] += conductance
    if (li !== undefined && ri !== undefined) {
      matrix[li][ri] -= conductance
      matrix[ri][li] -= conductance
    }
  }

  let sourceIndex = nodeList.length
  for (const source of sources) {
    if (source.props.enabled === false) continue
    const positive = find(endpointNode(source.id, '+'))
    const negative = find(endpointNode(source.id, '-'))
    const pi = nodeIndex.get(positive)
    const ni = nodeIndex.get(negative)
    if (pi !== undefined) {
      matrix[pi][sourceIndex] += 1
      matrix[sourceIndex][pi] += 1
    }
    if (ni !== undefined) {
      matrix[ni][sourceIndex] -= 1
      matrix[sourceIndex][ni] -= 1
    }
    rhs[sourceIndex] = numberProp(source, 'voltage', 9)
    sourceIndex += 1
  }

  const solution = solveLinear(matrix, rhs)
  if (!solution) {
    return { voltages: new Map(), currents, equivalentResistance: null, openCircuit: true, shortCircuit, sourceCount: sources.length }
  }

  const voltages = new Map<string, number>()
  for (const [node, index] of nodeIndex) voltages.set(node, solution[index])
  voltages.set(negativeNet, 0)

  for (const item of experiment.items) {
    if (item.typeId === 'resistor' || item.typeId === 'bulb' || item.typeId === 'ammeter') {
      const left = find(endpointNode(item.id, 'left'))
      const right = find(endpointNode(item.id, 'right'))
      const va = voltages.get(left) ?? 0
      const vb = voltages.get(right) ?? 0
      const resistance =
        item.typeId === 'resistor' || item.typeId === 'bulb'
          ? numberProp(item, 'resistance', item.typeId === 'bulb' ? 240 : 100)
          : numberProp(item, 'internalResistance', 0.01)
      currents.set(item.id, resistance > 0 ? (va - vb) / resistance : 0)
    }
  }

  const connectivityParents = new Map<string, string>()
  const connectivityFind = (node: string): string => {
    if (!connectivityParents.has(node)) connectivityParents.set(node, node)
    const parent = connectivityParents.get(node)!
    if (parent !== node) connectivityParents.set(node, connectivityFind(parent))
    return connectivityParents.get(node)!
  }
  const connectivityUnion = (a: string, b: string): void => {
    const ra = connectivityFind(a)
    const rb = connectivityFind(b)
    if (ra !== rb) connectivityParents.set(rb, ra)
  }
  for (const connection of experiment.connections) {
    connectivityUnion(
      endpointNode(connection.from.itemId, connection.from.portId),
      endpointNode(connection.to.itemId, connection.to.portId),
    )
  }
  for (const item of experiment.items) {
    if (item.typeId === 'resistor' || item.typeId === 'bulb' || item.typeId === 'ammeter') {
      connectivityUnion(endpointNode(item.id, 'left'), endpointNode(item.id, 'right'))
    } else if (item.typeId === 'switch' && item.props.closed === true) {
      connectivityUnion(endpointNode(item.id, 'left'), endpointNode(item.id, 'right'))
    }
  }
  const openCircuit =
    connectivityFind(endpointNode(battery.id, '+')) !== connectivityFind(endpointNode(battery.id, '-'))
  const totalResistance = experiment.items.reduce((sum, item) => {
    if (item.typeId === 'resistor' || item.typeId === 'bulb') {
      return sum + numberProp(item, 'resistance', item.typeId === 'bulb' ? 240 : 100)
    }
    if (item.typeId === 'ammeter') return sum + numberProp(item, 'internalResistance', 0.01)
    return sum
  }, 0)

  return {
    voltages,
    currents,
    equivalentResistance: totalResistance > 0 ? totalResistance : null,
    openCircuit,
    shortCircuit,
    sourceCount: sources.filter((item) => item.props.enabled !== false).length,
  }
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

    const dc = solveDcCircuit(experiment)
    if (experiment.items.some((item) => item.typeId === 'battery' || item.typeId === 'dc-supply')) {
      if (dc.sourceCount === 0) {
        log.push({ at: at(), level: 'warn', message: 'The power supply is switched off. No current is flowing.' })
      } else if (dc.openCircuit) {
        log.push({
          at: at(),
          level: 'warn',
          message: 'Open circuit detected. Add continuous connections between the source and load.',
        })
      } else if (dc.shortCircuit) {
        log.push({
          at: at(),
          level: 'error',
          message: 'Short circuit detected. Insert resistance or open a switch before energising the circuit.',
        })
      } else {
        for (const item of experiment.items) {
          if (item.typeId !== 'resistor' && item.typeId !== 'bulb' && item.typeId !== 'ammeter') continue
          const name = labelOf(item)
          const current = dc.currents.get(item.id) ?? 0
          const resistance =
            item.typeId === 'ammeter'
              ? numberProp(item, 'internalResistance', 0.01)
              : numberProp(item, 'resistance', item.typeId === 'bulb' ? 240 : 100)
          const voltageDrop = current * resistance
          const power = voltageDrop * current
          readings.push({ label: `${name} current`, value: (current * 1000).toFixed(2), unit: 'mA' })
          readings.push({ label: `${name} voltage`, value: voltageDrop.toFixed(2), unit: 'V' })
          readings.push({ label: `${name} power`, value: power.toFixed(3), unit: 'W' })
        }
        if (dc.equivalentResistance !== null) {
          readings.push({ label: 'Equivalent resistance', value: dc.equivalentResistance.toFixed(2), unit: 'Ω' })
        }
        const source = experiment.items.find((item) => item.typeId === 'battery' || item.typeId === 'dc-supply')
        const voltage = source ? numberProp(source, 'voltage', 9) : 0
        const loadCurrents = Array.from(dc.currents.values()).reduce((sum, value) => sum + Math.abs(value), 0)
        if (dc.equivalentResistance !== null && dc.equivalentResistance > 0) {
          readings.push({ label: 'Supply current', value: ((voltage / dc.equivalentResistance) * 1000).toFixed(2), unit: 'mA' })
        }
        log.push({
          at: at(),
          level: 'info',
          message: `DC circuit solved with MNA. Total displayed component current is ${(loadCurrents * 1000).toFixed(2)} mA.`,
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
