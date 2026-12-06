import type { Experiment, ItemType, RunResult, SimulationEngine } from '../types'
import { biologyEngine } from './biology'
import { chemistryEngine } from './chemistry'
import { physicsEngine } from './physics'

const engines: SimulationEngine[] = [chemistryEngine, biologyEngine, physicsEngine]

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

  return engine.run(experiment, types)
}

export * from './chemistry'
export * from './physics'
export * from './biology'
