import type { Item, ItemType } from '../../lib/types'

export const CIRCUIT_CATEGORIES = new Set(['electricity', 'power', 'instruments'])

export const COMPONENT_ICONS: Record<string, string> = {
  beaker: '🥣',
  'test-tube': '🧪',
  flask: '⚗️',
  burner: '🔥',
  pipette: '💧',
  balance: '⚖️',
  microscope: '🔬',
  petri: '🧫',
  slide: '▬',
  leaf: '🌿',
  pendulum: '🪀',
  spring: '〰️',
  ball: '⚽',
  battery: '🔋',
  resistor: '🔌',
  bulb: '💡',
  switch: '🎚️',
  ammeter: '🅰️',
  voltmeter: 'Ⓥ',
  lens: '🔍',
}

export interface Terminal {
  portId: string
  x: number
  y: number
  label: string
}

export function isCircuitType(type?: ItemType): boolean {
  return Boolean(type && CIRCUIT_CATEGORIES.has(type.category))
}

export function hasCircuitItems(items: Item[], typesById: Map<string, ItemType>): boolean {
  return items.some((item) => isCircuitType(typesById.get(item.typeId)))
}

export function terminalPositions(width: number, height: number, typeId: string): Terminal[] {
  if (typeId === 'battery' || typeId === 'dc-supply') {
    return [
      { portId: '+', x: width, y: height / 2 - 8, label: '+' },
      { portId: '-', x: width, y: height / 2 + 12, label: '-' },
    ]
  }
  return [
    { portId: 'left', x: 0, y: height / 2, label: '' },
    { portId: 'right', x: width, y: height / 2, label: '' },
  ]
}

export function terminalWorldPosition(
  item: Item,
  width: number,
  height: number,
  portId: string,
): { x: number; y: number } | null {
  const terminal = terminalPositions(width, height, item.typeId).find((candidate) => candidate.portId === portId)
  if (!terminal) return null
  const radians = (item.rotation * Math.PI) / 180
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return {
    x: item.position.x + terminal.x * cos - terminal.y * sin,
    y: item.position.y + terminal.x * sin + terminal.y * cos,
  }
}

export function orthogonalWirePoints(
  from: { x: number; y: number },
  to: { x: number; y: number },
): number[] {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (Math.abs(dx) < 1 || Math.abs(dy) < 1) return [from.x, from.y, to.x, to.y]
  if (Math.abs(dx) >= Math.abs(dy)) {
    const midX = from.x + dx / 2
    return [from.x, from.y, midX, from.y, midX, to.y, to.x, to.y]
  }
  const midY = from.y + dy / 2
  return [from.x, from.y, from.x, midY, to.x, midY, to.x, to.y]
}

export function polylineMidpoint(points: number[]): { x: number; y: number } {
  if (points.length < 4) return { x: 0, y: 0 }
  const segments: Array<{ x1: number; y1: number; x2: number; y2: number; length: number }> = []
  let total = 0
  for (let index = 0; index + 3 < points.length; index += 2) {
    const x1 = points[index]!
    const y1 = points[index + 1]!
    const x2 = points[index + 2]!
    const y2 = points[index + 3]!
    const length = Math.hypot(x2 - x1, y2 - y1)
    segments.push({ x1, y1, x2, y2, length })
    total += length
  }
  if (total === 0) return { x: points[0]!, y: points[1]! }
  let remaining = total / 2
  for (const segment of segments) {
    if (remaining <= segment.length) {
      const ratio = segment.length === 0 ? 0 : remaining / segment.length
      return {
        x: segment.x1 + (segment.x2 - segment.x1) * ratio,
        y: segment.y1 + (segment.y2 - segment.y1) * ratio,
      }
    }
    remaining -= segment.length
  }
  return { x: points[points.length - 2]!, y: points[points.length - 1]! }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function snapValue(value: number, grid: number): number {
  return Math.round(value / grid) * grid
}
