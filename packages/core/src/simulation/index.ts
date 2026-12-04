import type { Experiment, Item, ItemType, RunResult, SimulationEngine } from '../types'
import { evaluateFormula } from '../formulas/registry'
import { biologyEngine } from './biology'
import { chemistryEngine } from './chemistry'
import { physicsEngine } from './physics'

const engines: SimulationEngine[] = [chemistryEngine, biologyEngine, physicsEngine]

function labelOf(item: Item): string {
  return item.label.trim() || item.typeId.replace(/-/g, ' ')
}

function formatFormulaValue(value: number): string {
  if (!Number.isFinite(value)) return 'undefined'
  return String(Math.round(value * 1e6) / 1e6)
}

function applyFormulaItems(experiment: Experiment, result: RunResult): RunResult {
  const formulaItems = experiment.items.filter((item) => typeof item.props.formulaId === 'string')
  if (formulaItems.length === 0) return result

  const readings = [...result.readings]
  const log = [...result.log]
  const at = new Date().toISOString()

  for (const item of formulaItems) {
    const formulaId = item.props.formulaId as string
    const rawInputs = item.props.formulaInputs
    if (!rawInputs || typeof rawInputs !== 'object') continue

    const inputs: Record<string, number> = {}
    for (const [key, value] of Object.entries(rawInputs as Record<string, unknown>)) {
      if (typeof value === 'number' && Number.isFinite(value)) inputs[key] = value
    }

    const evaluated = evaluateFormula(formulaId, inputs)
    const name = labelOf(item)

    if (!evaluated) {
      log.push({ at, level: 'warn', message: `${name} references unknown formula "${formulaId}".` })
      continue
    }

    for (const output of evaluated.definition.outputs) {
      readings.push({
        label: `${name} ${output.label}`,
        value: formatFormulaValue(evaluated.values[output.key]),
        unit: output.unit,
      })
    }

    log.push({
      at,
      level: 'info',
      message: `${name}: ${evaluated.definition.name} calculated from the curriculum formula library.`,
    })
  }

  return { ...result, readings, log }
}

export function runSimulation(
  experiment: Experiment,
  types: Record<string, ItemType> = {},
): RunResult {
  const engine = engines.find((candidate) => candidate.supports(experiment.subject))

  if (!engine) {
    const now = new Date().toISOString()
    return {
      experimentId: experiment.id || 'unsaved',
      subject: experiment.subject,
      status: 'failed',
      startedAt: now,
      finishedAt: now,
      readings: [],
      charts: [],
      log: [{ at: now, level: 'error', message: 'No simulation engine is available for this subject.' }],
    }
  }

  return applyFormulaItems(experiment, engine.run(experiment, types))
}

export * from './chemistry'
export * from './physics'
export * from './biology'
