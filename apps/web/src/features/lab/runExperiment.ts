import type { Connection, Experiment, Item, ItemType, Subject } from '../../lib/types'
import { runSimulation, type RunResult } from '../../simulation'

interface RunOptions {
  subject: Subject
  id: string | null
  name: string
  ownerId: string
  items: Item[]
  connections: Connection[]
  catalogTypes?: ItemType[]
}

export function createRunResult({
  subject,
  id,
  name,
  ownerId,
  items,
  connections,
  catalogTypes,
}: RunOptions): RunResult {
  const now = new Date().toISOString()
  const experiment: Experiment = {
    id: id ?? 'unsaved',
    ownerId,
    name,
    subject,
    items,
    connections,
    createdAt: now,
    updatedAt: now,
  }
  const typeMap = Object.fromEntries((catalogTypes ?? []).map((type) => [type.id, type]))
  return runSimulation(experiment, typeMap)
}
