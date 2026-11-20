import { randomUUID } from 'node:crypto'
import type { Experiment, StoredUser } from '../types/domain'
import type {
  CreateExperimentInput,
  CreateUserInput,
  DataStore,
  UpdateExperimentInput,
} from './types'

function nowIso(): string {
  return new Date().toISOString()
}

export function createMemoryStore(): DataStore {
  const users = new Map<string, StoredUser>()
  const experiments = new Map<string, Experiment>()

  const usersByEmail = new Map<string, string>()

  return {
    users: {
      async findByEmail(email) {
        const id = usersByEmail.get(email.toLowerCase())
        return id ? users.get(id) ?? null : null
      },
      async findById(id) {
        return users.get(id) ?? null
      },
      async create(input: CreateUserInput) {
        const user: StoredUser = {
          id: randomUUID(),
          name: input.name,
          email: input.email.toLowerCase(),
          passwordHash: input.passwordHash,
          role: input.role,
          subjects: input.subjects,
          createdAt: nowIso(),
        }
        users.set(user.id, user)
        usersByEmail.set(user.email, user.id)
        return user
      },
    },
    experiments: {
      async listByOwner(ownerId) {
        return [...experiments.values()]
          .filter((experiment) => experiment.ownerId === ownerId)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      },
      async findById(id, ownerId) {
        const experiment = experiments.get(id)
        return experiment && experiment.ownerId === ownerId ? experiment : null
      },
      async create(ownerId, input: CreateExperimentInput) {
        const timestamp = nowIso()
        const experiment: Experiment = {
          id: randomUUID(),
          ownerId,
          name: input.name,
          subject: input.subject,
          items: input.items,
          connections: input.connections,
          createdAt: timestamp,
          updatedAt: timestamp,
        }
        experiments.set(experiment.id, experiment)
        return experiment
      },
      async update(id, ownerId, patch: UpdateExperimentInput) {
        const existing = experiments.get(id)
        if (!existing || existing.ownerId !== ownerId) return null

        const updated: Experiment = {
          ...existing,
          name: patch.name ?? existing.name,
          subject: patch.subject ?? existing.subject,
          items: patch.items ?? existing.items,
          connections: patch.connections ?? existing.connections,
          updatedAt: nowIso(),
        }
        experiments.set(id, updated)
        return updated
      },
      async remove(id, ownerId) {
        const existing = experiments.get(id)
        if (!existing || existing.ownerId !== ownerId) return false
        return experiments.delete(id)
      },
    },
  }
}
