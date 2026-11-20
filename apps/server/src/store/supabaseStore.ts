import { getSupabaseAdmin } from '../lib/supabase'
import type { Connection, Experiment, Item, Subject, StoredUser, UserRole } from '../types/domain'
import type {
  CreateExperimentInput,
  CreateUserInput,
  DataStore,
  UpdateExperimentInput,
} from './types'

interface ProfileRow {
  id: string
  name: string
  email: string
  password_hash: string
  role: UserRole
  subjects: Subject[]
  created_at: string
}

interface ExperimentRow {
  id: string
  owner_id: string
  name: string
  subject: Subject
  items: Item[]
  connections: Connection[]
  created_at: string
  updated_at: string
}

function toStoredUser(row: ProfileRow): StoredUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    subjects: row.subjects ?? [],
    createdAt: row.created_at,
  }
}

function toExperiment(row: ExperimentRow): Experiment {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    subject: row.subject,
    items: row.items ?? [],
    connections: row.connections ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function assertOk<T>(result: { data: T | null; error: { message: string } | null }): T | null {
  if (result.error) throw new Error(`Supabase error: ${result.error.message}`)
  return result.data
}

export function createSupabaseStore(): DataStore {
  const db = getSupabaseAdmin()

  return {
    users: {
      async findByEmail(email) {
        const result = await db
          .from('profiles')
          .select('*')
          .eq('email', email.toLowerCase())
          .maybeSingle<ProfileRow>()
        const row = assertOk(result)
        return row ? toStoredUser(row) : null
      },
      async findById(id) {
        const result = await db.from('profiles').select('*').eq('id', id).maybeSingle<ProfileRow>()
        const row = assertOk(result)
        return row ? toStoredUser(row) : null
      },
      async create(input: CreateUserInput) {
        const result = await db
          .from('profiles')
          .insert({
            name: input.name,
            email: input.email.toLowerCase(),
            password_hash: input.passwordHash,
            role: input.role,
            subjects: input.subjects,
          })
          .select('*')
          .single<ProfileRow>()
        const row = assertOk(result)
        if (!row) throw new Error('Supabase error: profile insert returned no row')
        return toStoredUser(row)
      },
    },
    experiments: {
      async listByOwner(ownerId) {
        const result = await db
          .from('experiments')
          .select('*')
          .eq('owner_id', ownerId)
          .order('updated_at', { ascending: false })
        return (assertOk(result) ?? []).map(toExperiment)
      },
      async findById(id, ownerId) {
        const result = await db
          .from('experiments')
          .select('*')
          .eq('id', id)
          .eq('owner_id', ownerId)
          .maybeSingle<ExperimentRow>()
        const row = assertOk(result)
        return row ? toExperiment(row) : null
      },
      async create(ownerId, input: CreateExperimentInput) {
        const result = await db
          .from('experiments')
          .insert({
            owner_id: ownerId,
            name: input.name,
            subject: input.subject,
            items: input.items,
            connections: input.connections,
          })
          .select('*')
          .single<ExperimentRow>()
        const row = assertOk(result)
        if (!row) throw new Error('Supabase error: experiment insert returned no row')
        return toExperiment(row)
      },
      async update(id, ownerId, patch: UpdateExperimentInput) {
        const payload: Record<string, unknown> = { updated_at: new Date().toISOString() }
        if (patch.name !== undefined) payload.name = patch.name
        if (patch.subject !== undefined) payload.subject = patch.subject
        if (patch.items !== undefined) payload.items = patch.items
        if (patch.connections !== undefined) payload.connections = patch.connections

        const result = await db
          .from('experiments')
          .update(payload)
          .eq('id', id)
          .eq('owner_id', ownerId)
          .select('*')
          .maybeSingle<ExperimentRow>()
        const row = assertOk(result)
        return row ? toExperiment(row) : null
      },
      async remove(id, ownerId) {
        const result = await db.from('experiments').delete().eq('id', id).eq('owner_id', ownerId)
        if (result.error) throw new Error(`Supabase error: ${result.error.message}`)
        return true
      },
    },
  }
}
