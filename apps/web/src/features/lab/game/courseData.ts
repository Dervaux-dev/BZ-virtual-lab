import type { Subject } from '../../../lib/types'

export type LabControlId =
  | 'reach'
  | 'grab'
  | 'move'
  | 'rotate'
  | 'use'
  | 'release'
  | 'resetHands'
  | 'resetBench'

export interface LabControlDef {
  id: LabControlId
  label: string
  hint: string
  shortcut: string
  tone: 'primary' | 'secondary' | 'utility'
}

export const LAB_CONTROLS: LabControlDef[] = [
  { id: 'reach', label: 'Reach', hint: 'Move hands toward the selected object', shortcut: 'R', tone: 'primary' },
  { id: 'grab', label: 'Grab', hint: 'Close fingers around the object', shortcut: 'G', tone: 'primary' },
  { id: 'move', label: 'Move', hint: 'Carry the object while holding it', shortcut: 'M', tone: 'primary' },
  { id: 'rotate', label: 'Rotate', hint: 'Turn the object carefully', shortcut: 'T', tone: 'primary' },
  { id: 'use', label: 'Use', hint: 'Pour, focus or operate the equipment', shortcut: 'U', tone: 'primary' },
  { id: 'release', label: 'Release', hint: 'Open fingers and place on the bench', shortcut: 'E', tone: 'primary' },
  { id: 'resetHands', label: 'Reset Hands', hint: 'Return hands to a relaxed position', shortcut: 'H', tone: 'utility' },
  { id: 'resetBench', label: 'Reset Bench', hint: 'Restore the starting experiment', shortcut: 'B', tone: 'utility' },
]

export interface CourseMeta {
  subject: Subject
  courseLabel: string
  courseShort: string
  experimentTitle: string
  experimentSubtitle: string
  missionTitle: string
  resultTitle: string
  resultSummary: string
  accent: string
  accentBright: string
  accentRgb: string
  accentSoft: string
  missionTargetId: string
  targetName: string
}

export const COURSE_META: Record<Subject, CourseMeta> = {
  chemistry: {
    subject: 'chemistry',
    courseLabel: 'CHEMISTRY LAB',
    courseShort: 'Chemistry',
    experimentTitle: 'Acid–Base Neutralisation',
    experimentSubtitle: 'Neutralise sodium hydroxide with hydrochloric acid',
    missionTitle: 'Neutralise the solution',
    resultTitle: 'Neutralisation complete',
    resultSummary: 'pH 7 · colourless solution · NaCl + H₂O',
    accent: '#22d3ee',
    accentBright: '#67e8f9',
    accentRgb: '34, 211, 238',
    accentSoft: 'rgba(34, 211, 238, 0.14)',
    missionTargetId: 'hcl',
    targetName: 'hydrochloric acid bottle',
  },
  biology: {
    subject: 'biology',
    courseLabel: 'BIOLOGY LAB',
    courseShort: 'Biology',
    experimentTitle: 'Microscope: Onion Cells',
    experimentSubtitle: 'Mount a wet slide and bring the cells into focus',
    missionTitle: 'Focus the onion cells',
    resultTitle: 'Specimen in focus',
    resultSummary: '400× · onion epidermis · cell walls & nuclei visible',
    accent: '#34d399',
    accentBright: '#6ee7b7',
    accentRgb: '52, 211, 153',
    accentSoft: 'rgba(52, 211, 153, 0.14)',
    missionTargetId: 'slide',
    targetName: 'glass slide',
  },
  physics: {
    subject: 'physics',
    courseLabel: 'PHYSICS LAB',
    courseShort: 'Physics',
    experimentTitle: 'Series Circuit & Ohm’s Law',
    experimentSubtitle: 'Install the switch, close the circuit and light the bulb',
    missionTitle: 'Light the circuit',
    resultTitle: 'Circuit complete',
    resultSummary: 'Bulb lit · I = V ÷ R · series current is shared',
    accent: '#60a5fa',
    accentBright: '#93c5fd',
    accentRgb: '96, 165, 250',
    accentSoft: 'rgba(96, 165, 250, 0.14)',
    missionTargetId: 'switch',
    targetName: 'circuit switch',
  },
}

export const SUBJECT_ORDER: Subject[] = ['chemistry', 'biology', 'physics']

export interface MissionStep {
  title: string
  body: string
  control?: LabControlId
  objectId?: string
  index: number
  total: number
}

export interface ObjectInfo {
  id: string
  name: string
  detail: string
}

export const OBJECT_INFO: Record<Subject, Record<string, ObjectInfo>> = {
  chemistry: {
    hcl: { id: 'hcl', name: 'Hydrochloric acid', detail: '0.1 M HCl · corrosive' },
    beaker: { id: 'beaker', name: 'Sodium hydroxide', detail: '0.1 M NaOH + indicator' },
    flask: { id: 'flask', name: 'Copper sulfate', detail: '0.5 M CuSO₄ · reference' },
    burner: { id: 'burner', name: 'Bunsen burner', detail: 'Use to light or extinguish' },
  },
  biology: {
    microscope: { id: 'microscope', name: 'Compound microscope', detail: 'Rotating nosepiece · focus knob' },
    slide: { id: 'slide', name: 'Onion epidermis slide', detail: 'Stained wet mount' },
    petri: { id: 'petri', name: 'Petri dish', detail: 'Nutrient agar culture' },
    leaf: { id: 'leaf', name: 'Leaf specimen', detail: 'Fresh bean leaf' },
  },
  physics: {
    switch: { id: 'switch', name: 'Circuit switch', detail: 'Single-pole switch · open' },
    battery: { id: 'battery', name: 'DC power supply', detail: 'Terminals + and −' },
    resistor: { id: 'resistor', name: 'Resistor', detail: 'Fixed resistor in series' },
    bulb: { id: 'bulb', name: 'Filament lamp', detail: 'Lights when current flows' },
    ammeter: { id: 'ammeter', name: 'Ammeter', detail: 'Measures current in series (0–1.5 A)' },
  },
}

export type SceneEffect =
  | { type: 'pour' }
  | { type: 'toggleBurner'; on: boolean }
  | { type: 'slidePlaced' }
  | { type: 'focused' }
  | { type: 'switchInstalled' }
  | { type: 'switchToggled'; closed: boolean }
  | { type: 'powerToggled'; on: boolean }

export type Objective = '4x' | '10x' | '40x'

export interface UseContext {
  neutralised: boolean
  burnerOn: boolean
  slidePlaced: boolean
  focused: boolean
  lampOn: boolean
  objective: Objective
  switchInstalled: boolean
  switchClosed: boolean
  powerOn: boolean
  voltage: number
  resistance: number
}

export interface UseResult {
  ok: boolean
  message: string
  tone?: 'info' | 'success' | 'warn'
  effect?: SceneEffect
}

export interface ReleaseResult {
  onTarget: boolean
  effect?: SceneEffect
}

export interface ScenePoint {
  x: number
  y: number
  z: number
}

export interface LabSceneApi {
  reach(id: string): Promise<void>
  grab(id: string): Promise<void>
  moveHeldTo(point: ScenePoint): Promise<void>
  setCarryMode(active: boolean): void
  rotate(id: string): Promise<void>
  use(id: string | null, heldId: string | null, ctx: UseContext): Promise<UseResult>
  release(id: string, snap: ScenePoint | null): Promise<ReleaseResult>
  resetHands(): void
  resetBench(): void
  select(id: string | null): void
  isOverTarget(id: string): boolean
  setTargetVisible(visible: boolean): void
  setIndicator(indicator: 'phenolphthalein' | 'bromothymol'): void
  setBurner(on: boolean): void
  setPhysics(opts: { voltage: number; resistance: number; power: boolean; installed: boolean; closed: boolean }): void
  setMicroscope(opts: { lamp: boolean; objective: string; focus: number; slidePlaced: boolean }): void
}
