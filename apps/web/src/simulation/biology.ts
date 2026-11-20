import type { Item } from '../lib/types'
import type { RunLogEntry, RunReading, RunResult, SimulationEngine } from './types'

function stringProp(item: Item, key: string, fallback: string): string {
  const value = item.props[key]
  return typeof value === 'string' ? value : fallback
}

function numberProp(item: Item, key: string, fallback: number): number {
  const value = item.props[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function labelOf(item: Item): string {
  return item.label.trim() || item.typeId.replace(/-/g, ' ')
}

export const biologyEngine: SimulationEngine = {
  supports: (subject) => subject === 'biology',

  run(experiment, _types): RunResult {
    const log: RunLogEntry[] = []
    const readings: RunReading[] = []
    const at = (): string => new Date().toISOString()

    const meta = {
      experimentId: experiment.id || 'unsaved',
      subject: experiment.subject,
      status: 'completed' as const,
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
    }

    if (experiment.items.length === 0) {
      return {
        ...meta,
        status: 'failed',
        readings,
        charts: [],
        log: [{ at: at(), level: 'error', message: 'Add a specimen and microscope before running.' }],
      }
    }

    const microscopes = experiment.items.filter((item) => item.typeId === 'microscope')
    const slides = experiment.items.filter((item) => item.typeId === 'glass-slide')

    for (const microscope of microscopes) {
      const magnification = stringProp(microscope, 'magnification', '400x')
      readings.push({ label: `${labelOf(microscope)} magnification`, value: magnification })
      log.push({
        at: at(),
        level: 'info',
        message: `${labelOf(microscope)} set to ${magnification} with light ${microscope.props.light === false ? 'off' : 'on'}.`,
      })
    }

    for (const slide of slides) {
      const specimen = stringProp(slide, 'specimen', 'none')
      const stain = stringProp(slide, 'stain', 'none')
      readings.push({ label: `${labelOf(slide)} specimen`, value: specimen })
      log.push({
        at: at(),
        level: 'info',
        message: `Slide "${labelOf(slide)}" holds ${specimen}${stain === 'none' ? '' : ` stained with ${stain}`}.`,
      })
    }

    if (slides.length > 0 && microscopes.length === 0) {
      log.push({
        at: at(),
        level: 'warn',
        message: 'A slide is on the bench but no microscope is available to view it.',
      })
    }

    for (const dish of experiment.items.filter((item) => item.typeId === 'petri-dish')) {
      const sample = stringProp(dish, 'sample', 'none')
      const temperature = numberProp(dish, 'temperature', 25)
      readings.push({ label: `${labelOf(dish)} temperature`, value: temperature.toFixed(0), unit: 'C' })
      log.push({
        at: at(),
        level: 'info',
        message: `Culture "${labelOf(dish)}" (${sample}) is ${dish.props.incubated === true ? 'incubating' : 'not incubating'} at ${temperature.toFixed(0)} C.`,
      })
    }

    for (const leaf of experiment.items.filter((item) => item.typeId === 'leaf')) {
      log.push({
        at: at(),
        level: 'info',
        message: `Leaf specimen: ${stringProp(leaf, 'species', 'unknown')} (${stringProp(leaf, 'colour', 'green')}).`,
      })
    }

    if (readings.length === 0) {
      log.push({ at: at(), level: 'warn', message: 'No measurable biology equipment was found.' })
    }

    return { ...meta, readings, charts: [], log }
  },
}
