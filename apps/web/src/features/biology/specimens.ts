/**
 * Specimen catalogue for the Biology microscope workstation.
 *
 * `x` / `y` are logical field coordinates (0..1000, origin top-left) used by
 * both the SVG specimen drawings and the label projection helpers. `dx` / `dy`
 * are the label offsets from the structure in the same logical units.
 */

export type SpecimenId = 'onion' | 'plant' | 'animal' | 'leaf'
export type Objective = '40x' | '100x' | '400x' | '1000x'
export type StainId = 'none' | 'iodine' | 'methyleneBlue' | 'eosin'

export interface SpecimenStructure {
  /** Also the suffix of its name/description translation keys. */
  key: 'cellWall' | 'cellMembrane' | 'nucleus' | 'cytoplasm' | 'vacuole' | 'chloroplast' | 'upperEpidermis' | 'palisade' | 'spongy' | 'vascularBundle' | 'lowerEpidermis' | 'stoma' | 'airSpace'
  x: number
  y: number
  dx: number
  dy: number
}

export interface Specimen {
  id: SpecimenId
  kind: 'plant' | 'animal'
  descriptionKey: string
  recommendedStain: StainId
  focus: { x: number; y: number }
  structures: SpecimenStructure[]
}

export const SPECIMEN_IDS: SpecimenId[] = ['onion', 'plant', 'animal', 'leaf']
export const OBJECTIVES: Objective[] = ['40x', '100x', '400x', '1000x']
export const STAINS: StainId[] = ['none', 'iodine', 'methyleneBlue', 'eosin']

/** Field zoom factor for each objective (40x shows the whole specimen). */
export const ZOOM_BY_OBJECTIVE: Record<Objective, number> = {
  '40x': 0.85,
  '100x': 1.25,
  '400x': 2,
  '1000x': 3,
}

export const STAIN_TINTS: Record<StainId, { color: string; opacity: number }> = {
  none: { color: '#000000', opacity: 0 },
  iodine: { color: '#d97706', opacity: 0.22 },
  methyleneBlue: { color: '#2563eb', opacity: 0.3 },
  eosin: { color: '#ec4899', opacity: 0.2 },
}

export const SPECIMENS: Record<SpecimenId, Specimen> = {
  onion: {
    id: 'onion',
    kind: 'plant',
    descriptionKey: 'microscope.specimenNotes.onion',
    recommendedStain: 'iodine',
    focus: { x: 640, y: 480 },
    structures: [
      { key: 'cellWall', x: 775, y: 380, dx: -170, dy: -125 },
      { key: 'cellMembrane', x: 757, y: 525, dx: -155, dy: 100 },
      { key: 'nucleus', x: 540, y: 455, dx: 60, dy: -140 },
      { key: 'vacuole', x: 650, y: 470, dx: 130, dy: 0 },
      { key: 'cytoplasm', x: 690, y: 520, dx: 90, dy: 120 },
    ],
  },
  plant: {
    id: 'plant',
    kind: 'plant',
    descriptionKey: 'microscope.specimenNotes.plant',
    recommendedStain: 'none',
    focus: { x: 520, y: 500 },
    structures: [
      { key: 'cellWall', x: 370, y: 520, dx: -150, dy: 85 },
      { key: 'cellMembrane', x: 386, y: 480, dx: -160, dy: -95 },
      { key: 'nucleus', x: 432, y: 432, dx: -80, dy: -150 },
      { key: 'vacuole', x: 535, y: 500, dx: 150, dy: -30 },
      { key: 'chloroplast', x: 592, y: 568, dx: 130, dy: 100 },
      { key: 'cytoplasm', x: 468, y: 586, dx: -60, dy: 130 },
    ],
  },
  animal: {
    id: 'animal',
    kind: 'animal',
    descriptionKey: 'microscope.specimenNotes.animal',
    recommendedStain: 'methyleneBlue',
    focus: { x: 500, y: 500 },
    structures: [
      { key: 'cellMembrane', x: 332, y: 512, dx: -150, dy: 70 },
      { key: 'nucleus', x: 506, y: 495, dx: 135, dy: -110 },
      { key: 'cytoplasm', x: 592, y: 568, dx: 125, dy: 100 },
    ],
  },
  leaf: {
    id: 'leaf',
    kind: 'plant',
    descriptionKey: 'microscope.specimenNotes.leaf',
    recommendedStain: 'none',
    focus: { x: 520, y: 470 },
    structures: [
      { key: 'upperEpidermis', x: 470, y: 130, dx: -30, dy: -75 },
      { key: 'palisade', x: 390, y: 300, dx: -140, dy: -45 },
      { key: 'spongy', x: 510, y: 560, dx: -70, dy: 60 },
      { key: 'vascularBundle', x: 752, y: 590, dx: 95, dy: -110 },
      { key: 'lowerEpidermis', x: 620, y: 810, dx: 95, dy: 65 },
      { key: 'stoma', x: 300, y: 812, dx: -150, dy: 60 },
      { key: 'airSpace', x: 640, y: 690, dx: 120, dy: 95 },
    ],
  },
}

export function isSpecimenId(value: string | null | undefined): value is SpecimenId {
  return value === 'onion' || value === 'plant' || value === 'animal' || value === 'leaf'
}

export function isObjective(value: string | null | undefined): value is Objective {
  return value === '40x' || value === '100x' || value === '400x' || value === '1000x'
}

export function nextOf<T>(list: T[], current: T): T {
  const index = list.indexOf(current)
  return list[(index + 1) % list.length]
}

/** 0 when sharply focused (focus = 100), up to 1 fully defocused (focus = 0). */
export function focusDeviation(focus: number): number {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(focus) ? focus : 100))
  return Math.min(1, Math.abs(clamped - 100) / 100)
}

/** Blur radius in CSS pixels for the specimen drawing. */
export function blurForFocus(focus: number, objective: Objective): number {
  const deviation = focusDeviation(focus)
  if (deviation === 0) return 0
  const zoom = ZOOM_BY_OBJECTIVE[objective]
  return Math.round(deviation ** 1.25 * (1.4 + zoom * 3.4) * 100) / 100
}

export function focusStatusKey(focus: number): 'sharp' | 'soft' | 'blurry' {
  const deviation = focusDeviation(focus)
  if (deviation <= 0.04) return 'sharp'
  if (deviation <= 0.35) return 'soft'
  return 'blurry'
}

export interface ProjectedStructure {
  point: { x: number; y: number }
  anchor: { x: number; y: number }
  /** True when the structure itself lies inside the visible field of view. */
  visible: boolean
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

/**
 * Map a structure from logical field coordinates onto the viewer as
 * percentages (0..100). The field zooms about the specimen focus point; label
 * anchors grow more slowly than the drawing so labels stay near their target.
 */
export function projectStructure(specimen: Specimen, objective: Objective, structure: SpecimenStructure): ProjectedStructure {
  const zoom = ZOOM_BY_OBJECTIVE[objective]
  const toPercent = (x: number, y: number) => ({
    x: 50 + ((x - specimen.focus.x) * zoom) / 10,
    y: 50 + ((y - specimen.focus.y) * zoom) / 10,
  })
  const point = toPercent(structure.x, structure.y)
  const labelScale = Math.sqrt(zoom)
  const rawAnchor = {
    x: point.x + (structure.dx * labelScale) / 10,
    y: point.y + (structure.dy * labelScale) / 10,
  }
  return {
    point,
    anchor: { x: clamp(rawAnchor.x, 6, 94), y: clamp(rawAnchor.y, 6, 94) },
    visible: point.x >= 7 && point.x <= 93 && point.y >= 7 && point.y <= 93,
  }
}
