import type { Connection, Experiment, Item, StoredUser, Subject, UserRole } from '../types/domain'

export interface CreateUserInput {
  name: string
  email: string
  passwordHash: string
  role: UserRole
  subjects: Subject[]
}

export interface CreateExperimentInput {
  name: string
  subject: Subject
  items: Item[]
  connections: Connection[]
}

export interface UpdateExperimentInput {
  name?: string
  subject?: Subject
  items?: Item[]
  connections?: Connection[]
}

export interface DataStore {
  users: {
    findByEmail(email: string): Promise<StoredUser | null>
    findById(id: string): Promise<StoredUser | null>
    create(input: CreateUserInput): Promise<StoredUser>
  }
  experiments: {
    listByOwner(ownerId: string): Promise<Experiment[]>
    findById(id: string, ownerId: string): Promise<Experiment | null>
    create(ownerId: string, input: CreateExperimentInput): Promise<Experiment>
    update(id: string, ownerId: string, patch: UpdateExperimentInput): Promise<Experiment | null>
    remove(id: string, ownerId: string): Promise<boolean>
  }
}
