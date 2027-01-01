import type { Experiment, Item, ReagentAddition, ReagentPhase, RunChart, RunLogEntry, RunReading, RunResult, SimulationEngine } from '../types'

const VESSELS = new Set(['beaker', 'test-tube', 'flask'])

export interface Reagent {
  label: string
  ph: number
  kind: 'acid' | 'base' | 'neutral'
  phase: ReagentPhase
  color: string
}

export const REAGENTS: Record<string, Reagent> = {
  water: { label: 'Water', ph: 7, kind: 'neutral', phase: 'liquid', color: '#a5f3fc' },
  'hydrochloric-acid': { label: 'Hydrochloric acid', ph: 1, kind: 'acid', phase: 'liquid', color: '#ef4444' },
  'sulfuric-acid': { label: 'Sulfuric acid', ph: 1, kind: 'acid', phase: 'liquid', color: '#f59e0b' },
  'nitric-acid': { label: 'Nitric acid', ph: 1, kind: 'acid', phase: 'liquid', color: '#eab308' },
  'phosphoric-acid': { label: 'Phosphoric acid', ph: 2, kind: 'acid', phase: 'liquid', color: '#facc15' },
  'acetic-acid': { label: 'Acetic acid', ph: 3, kind: 'acid', phase: 'liquid', color: '#f97316' },
  'citric-acid': { label: 'Citric acid', ph: 3, kind: 'acid', phase: 'liquid', color: '#fde047' },
  'carbonic-acid': { label: 'Carbonic acid', ph: 4, kind: 'acid', phase: 'liquid', color: '#a5f3fc' },
  'sodium-hydroxide': { label: 'Sodium hydroxide', ph: 13, kind: 'base', phase: 'liquid', color: '#a855f7' },
  'potassium-hydroxide': { label: 'Potassium hydroxide', ph: 13, kind: 'base', phase: 'liquid', color: '#c084fc' },
  'calcium-hydroxide': { label: 'Calcium hydroxide', ph: 12, kind: 'base', phase: 'liquid', color: '#e9d5ff' },
  ammonia: { label: 'Ammonia solution', ph: 11, kind: 'base', phase: 'liquid', color: '#60a5fa' },
  'sodium-bicarbonate': { label: 'Sodium bicarbonate', ph: 8, kind: 'base', phase: 'solid', color: '#f8fafc' },
  'copper-sulfate': { label: 'Copper(II) sulfate', ph: 5, kind: 'neutral', phase: 'solid', color: '#3b82f6' },
  'sodium-chloride': { label: 'Sodium chloride', ph: 7, kind: 'neutral', phase: 'solid', color: '#f1f5f9' },
}

export function reagentAdditions(item: Item): ReagentAddition[] {
  const value = item.props.reagentAdditions
  if (!Array.isArray(value)) return []
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return []
    const candidate = entry as Partial<ReagentAddition>
    if (
      typeof candidate.reagent !== 'string' ||
      typeof candidate.amount !== 'number' ||
      !Number.isFinite(candidate.amount) ||
      candidate.amount <= 0
    ) {
      return []
    }
    const phase: ReagentPhase = candidate.phase === 'solid' ? 'solid' : 'liquid'
    return [{ reagent: candidate.reagent, amount: candidate.amount, phase }]
  })
}

/**
 * True when a vessel holds the classic baking-soda + acid mixture, which
 * fizzes ("bursts") as the solid dissolves and gives off carbon dioxide.
 */
export function isEffervescent(item: Item): boolean {
  const additions = reagentAdditions(item)
  const bicarbonate = additions.some(
    (addition) => addition.reagent === 'sodium-bicarbonate' && addition.phase === 'solid',
  )
  const acid = additions.some(
    (addition) => addition.phase === 'liquid' && REAGENTS[addition.reagent]?.kind === 'acid',
  )
  return bicarbonate && acid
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

export function mixturePh(solutions: Array<{ reagent: Reagent; volume: number }>): number {
  if (solutions.length === 0) return 7
  const acids = solutions.filter((solution) => solution.reagent.kind === 'acid')
  const bases = solutions.filter((solution) => solution.reagent.kind === 'base')
  if (acids.length > 0 && bases.length > 0) {
    return calculateNeutralisationPh(
      acids.reduce((total, solution) => total + solution.volume, 0),
      bases.reduce((total, solution) => total + solution.volume, 0),
    )
  }
  const totalVolume = solutions.reduce((total, solution) => total + solution.volume, 0)
  if (totalVolume <= 0) return solutions[0].reagent.ph
  return solutions.reduce((total, solution) => total + solution.reagent.ph * solution.volume, 0) / totalVolume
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
    let reagentVessels = 0

    for (const vessel of vessels) {
      const name = labelOf(vessel)
      const additions = reagentAdditions(vessel)

      if (additions.length === 0) {
        const contents = stringProp(vessel, 'contents', 'none')
        const reagent = REAGENTS[contents]

        if (!reagent) {
          log.push({ at: at(), level: 'info', message: `${name} is empty; no reading taken.` })
          continue
        }

        const volume = numberProp(vessel, 'volume', 0)
        if (volume <= 0) {
          log.push({ at: at(), level: 'warn', message: `${name} has no reagent volume; no reading taken.` })
          continue
        }

        reagentVessels += 1
        solutions.push({ item: vessel, reagent, volume })
        readings.push({ label: `${name} pH`, value: reagent.ph.toFixed(1) })
        readings.push({ label: `${name} volume`, value: volume.toFixed(0), unit: 'ml' })
        log.push({
          at: at(),
          level: 'info',
          message: `Prepared ${reagent.label} (${volume.toFixed(0)} ml) in ${name}.`,
        })
        continue
      }

      const added: Array<{ addition: ReagentAddition; info: Reagent }> = []
      for (const addition of additions) {
        const info = REAGENTS[addition.reagent]
        if (!info) continue
        added.push({ addition, info })
        const unit = addition.phase === 'liquid' ? 'ml' : 'g'
        log.push({
          at: at(),
          level: 'info',
          message: `${info.label} (${addition.amount.toFixed(1)} ${unit}) was added to ${name}.`,
        })
      }

      if (added.length === 0) {
        log.push({ at: at(), level: 'info', message: `${name} is empty; no reading taken.` })
        continue
      }

      reagentVessels += 1
      const liquids = added.filter((entry) => entry.addition.phase === 'liquid')
      const volume = liquids.reduce((total, entry) => total + entry.addition.amount, 0)

      if (isEffervescent(vessel)) {
        log.push({
          at: at(),
          level: 'info',
          message: `Effervescence observed in ${name} as solid particles dissolved in the acid.`,
        })
      }

      if (volume <= 0) {
        log.push({
          at: at(),
          level: 'warn',
          message: `${name} contains solids only; no liquid volume reading was taken.`,
        })
        continue
      }

      const ph = mixturePh(liquids.map((entry) => ({ reagent: entry.info, volume: entry.addition.amount })))
      const dominant = liquids.reduce((best, entry) => (entry.addition.amount > best.addition.amount ? entry : best), liquids[0]).info
      const reagent: Reagent = {
        ...dominant,
        ph,
        kind: ph < 6.5 ? 'acid' : ph > 7.5 ? 'base' : 'neutral',
      }

      solutions.push({ item: vessel, reagent, volume })
      readings.push({ label: `${name} pH`, value: ph.toFixed(2) })
      readings.push({ label: `${name} volume`, value: volume.toFixed(0), unit: 'ml' })
      log.push({
        at: at(),
        level: 'info',
        message: `${name} now contains ${volume.toFixed(0)} ml of mixed solution at pH ${ph.toFixed(2)}.`,
      })
    }

    const acids = solutions.filter((solution) => solution.reagent.kind === 'acid')
    const bases = solutions.filter((solution) => solution.reagent.kind === 'base')

    if (acids.length > 0 && bases.length > 0) {
      const acidVolume = acids.reduce((total, solution) => total + solution.volume, 0)
      const baseVolume = bases.reduce((total, solution) => total + solution.volume, 0)
      const ph = mixturePh(solutions)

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
      const intensity = clamp(numberProp(burner, 'flameIntensity', 1), 0.2, 2)
      const temperature = numberProp(burner, 'temperature', 20)
      readings.push({ label: `${labelOf(burner)} temperature`, value: temperature.toFixed(0), unit: 'C' })
      readings.push({ label: `${labelOf(burner)} flame intensity`, value: intensity.toFixed(1) })
      log.push({
        at: at(),
        level: 'info',
        message: `${labelOf(burner)} is lit at ${temperature.toFixed(0)} C with flame intensity ${intensity.toFixed(1)}.`,
      })
    }

    if (solutions.length === 0 && reagentVessels === 0) {
      log.push({ at: at(), level: 'warn', message: 'No vessel contained a reagent.' })
    }

    return { ...meta, readings, log, charts }
  },
}
