import { HttpError } from '../lib/errors'
import type { ExperimentCreateInput, ExperimentUpdateInput } from '../lib/schemas'
import { getStore } from '../store'
import type { Experiment, Subject } from '../types/domain'

export async function listExperiments(ownerId: string): Promise<Experiment[]> {
  return getStore().experiments.listByOwner(ownerId)
}

export async function getExperiment(id: string, ownerId: string): Promise<Experiment> {
  const experiment = await getStore().experiments.findById(id, ownerId)
  if (!experiment) throw new HttpError(404, 'Experiment not found', 'NOT_FOUND')
  return experiment
}

export async function createExperiment(
  ownerId: string,
  input: ExperimentCreateInput,
): Promise<Experiment> {
  return getStore().experiments.create(ownerId, input)
}

export async function updateExperiment(
  id: string,
  ownerId: string,
  input: ExperimentUpdateInput,
): Promise<Experiment> {
  const experiment = await getStore().experiments.update(id, ownerId, input)
  if (!experiment) throw new HttpError(404, 'Experiment not found', 'NOT_FOUND')
  return experiment
}

export async function deleteExperiment(id: string, ownerId: string): Promise<void> {
  const removed = await getStore().experiments.remove(id, ownerId)
  if (!removed) throw new HttpError(404, 'Experiment not found', 'NOT_FOUND')
}

export function isSubject(value: string): value is Subject {
  return value === 'chemistry' || value === 'biology' || value === 'physics'
}
