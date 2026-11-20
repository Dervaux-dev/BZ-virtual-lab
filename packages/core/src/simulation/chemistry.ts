import type { Experiment, Item, RunChart, RunLogEntry, RunReading, RunResult, SimulationEngine } from '../types'

const VESSELS = new Set(['beaker', 'test-tube', 'flask'])

export interface Reagent {
  label: string
  ph: number
  kind: 'acid' | 'base' | 'neutral'
}

export const REAGENTS: Record<string, Reagent> = {
  water: { label: 'Water', ph: 7, kind: 'neutral' },
  'hydrochloric-acid': { label: 'Hydrochloric acid', ph: 1, kind: 'acid' },
  'sulfuric-acid': { label: 'Sulfuric acid', ph: 1, kind: 'acid' },
  'nitric-acid': { label: 'Nitric acid', ph: 1, kind: 'acid' },
  'phosphoric-acid': { label: 'Phosphoric acid', ph: 2, kind: 'acid' },
  'acetic-acid': { label: 'Acetic acid', ph: 3, kind: 'acid' },
  'citric-acid': { label: 'Citric acid', ph: 3, kind: 'acid' },
  'carbonic-acid': { label: 'Carbonic acid', ph: 4, kind: 'acid' },
  'sodium-hydroxide': { label: 'Sodium hydroxide', ph: 13, kind: 'base' },
  'potassium-hydroxide': { label: 'Potassium hydroxide', ph: 13, kind: 'base' },
  'calcium-hydroxide': { label: 'Calcium hydroxide', ph: 12, kind: 'base' },
  ammonia: { label: 'Ammonia solution', ph: 11, kind: 'base' },
  'sodium-bicarbonate': { label: 'Sodium bicarbonate', ph: 8, kind: 'base' },
  'copper-sulfate': { label: 'Copper(II) sulfate', ph: 5, kind: 'neutral' },
  'sodium-chloride': { label: 'Sodium chloride', ph: 7, kind: 'neutral' },
}

function numberProp(item: Item, key: string, fallback: number): number {
  const value = item.props[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function stringProp(item: Item, key: string, fallback: string): string {
  const value = item.props[key]
  return typeof value === 'string' ? value : fallback
}

function labelOf(item: Item): string {
  return item.label.trim() || item.typeId.replace(/-/g, ' ')
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function calculateNeutralisationPh(acidVolume: number, baseVolume: number): number {
  const totalVolume = acidVolume + baseVolume
  const excess = Math.abs(acidVolume - baseVolume)
  if (totalVolume <= 0 || excess <= 1e-9) return 7
  const ratio = excess / totalVolume
  return acidVolume > baseVolume ? clamp(-Math.log10(ratio), 0, 14) : clamp(14 + Math.log10(ratio), 0, 14)
}

function base(e: Experiment, status: RunResult['status']): Omit<RunResult, 'readings' | 'log' | 'charts'> {
  return {
    experimentId: e.id || 'unsaved',
    subject: e.subject,
    status,
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
  }
}

export const chemistryEngine: SimulationEngine = {
  supports: (subject) => subject === 'chemistry',

  run(experiment, _types): RunResult {
    const meta = base(experiment, 'completed')
    const log: RunLogEntry[] = []
    const readings: RunReading[] = []
    const charts: RunChart[] = []

    const at = (): string => new Date().toISOString()

    if (experiment.items.length === 0) {
      return {
        ...base(experiment, 'failed'),
        readings,
        charts,
        log: [{ at: at(), level: 'error', message: 'Add glassware and reagents before running.' }],
      }
    }

    const vessels = experiment.items.filter((item) => VESSELS.has(item.typeId))
    const solutions: Array<{ item: Item; reagent: Reagent; volume: number }> = []

    for (const vessel of vessels) {
      const name = labelOf(vessel)
      const contents = stringProp(vessel, 'contents', 'none')
      const reagent = REAGENTS[contents]

      if (!reagent) {
        log.push({ at: at(), level: 'info', message: `${name} is empty; no reading taken.` })
        continue
      }

      const volume = numberProp(vessel, 'volume', 0)
      solutions.push({ item: vessel, reagent, volume })

      readings.push({ label: `${name} pH`, value: reagent.ph.toFixed(1) })
      readings.push({ label: `${name} volume`, value: volume.toFixed(0), unit: 'ml' })
      log.push({
        at: at(),
        level: 'info',
        message: `Prepared ${reagent.label} (${volume.toFixed(0)} ml) in ${name}.`,
      })
    }

    const acids = solutions.filter((solution) => solution.reagent.kind === 'acid')
    const bases = solutions.filter((solution) => solution.reagent.kind === 'base')

    if (acids.length > 0 && bases.length > 0) {
      const acidVolume = acids.reduce((total, solution) => total + solution.volume, 0)
      const baseVolume = bases.reduce((total, solution) => total + solution.volume, 0)
      const ph = calculateNeutralisationPh(acidVolume, baseVolume)

      readings.push({ label: 'Mixture pH', value: ph.toFixed(2) })
      log.push({
        at: at(),
        level: 'info',
        message: `Neutralisation: ${acidVolume.toFixed(0)} ml acid + ${baseVolume.toFixed(0)} ml base gives pH ${ph.toFixed(2)}.`,
      })

      const acidPh = acids.reduce((total, solution) => total + solution.reagent.ph, 0) / acids.length
      const basePh = bases.reduce((total, solution) => total + solution.reagent.ph, 0) / bases.length

      charts.push({
        title: 'pH before and after mixing',
        type: 'bar',
        labels: ['Acid', 'Base', 'Mixture'],
        series: [
          {
            label: 'pH',
            data: [Number(acidPh.toFixed(2)), Number(basePh.toFixed(2)), Number(ph.toFixed(2))],
          },
        ],
      })
    } else if (solutions.length > 0) {
      charts.push({
        title: 'pH by vessel',
        type: 'bar',
        labels: solutions.map((solution) => labelOf(solution.item)),
        series: [{ label: 'pH', data: solutions.map((solution) => solution.reagent.ph) }],
      })
    }

    for (const burner of experiment.items.filter((item) => item.typeId === 'bunsen-burner')) {
      if (burner.props.flame !== true) continue
      const temperature = numberProp(burner, 'temperature', 20)
      readings.push({ label: `${labelOf(burner)} temperature`, value: temperature.toFixed(0), unit: 'C' })
      log.push({
        at: at(),
        level: 'info',
        message: `${labelOf(burner)} is lit at ${temperature.toFixed(0)} C.`,
      })
    }

    if (solutions.length === 0) {
      log.push({ at: at(), level: 'warn', message: 'No vessel contained a reagent.' })
    }

    return { ...meta, readings, log, charts }
  },
}
