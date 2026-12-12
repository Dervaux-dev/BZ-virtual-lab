import { getSupabaseAdmin } from '../lib/supabase'
import type { Connection, Experiment, Item, Subject, StoredUser, UserRole } from '../types/domain'
import { PendingPaymentExistsError } from './types'
import type {
  AccessStatus,
  CreateExperimentInput,
  CreateUserInput,
  DataStore,
  PaymentAttempt,
  PaymentProvider,
  PaymentStatus,
  SchoolAccessCode,
  UpdateExperimentInput,
} from './types'

import { randomUUID } from 'node:crypto'

interface ProfileRow {
  id: string
  name: string
  email: string
  password_hash: string
  role: UserRole
  subjects: Subject[]
  created_at: string
  school_name: string | null
  school_code_id: string | null
  paid_until: string | null
  trial_ends_at: string | null
}

interface SchoolCodeRow {
  id: string
  code: string
  school_name: string
  active: boolean
  expires_at: string | null
  max_uses: number | null
  created_at: string
}

interface PaymentRow {
  id: string
  user_id: string
  provider: PaymentProvider
  phone: string
  status: PaymentStatus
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
    schoolName: row.school_name ?? undefined,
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

function toSchoolAccessCode(row: SchoolCodeRow): SchoolAccessCode {
  return {
    id: row.id,
    code: row.code,
    schoolName: row.school_name,
    active: row.active,
    expiresAt: row.expires_at,
    maxUses: row.max_uses,
    usedCount: 0,
    createdAt: row.created_at,
  }
}

function toPaymentAttempt(row: PaymentRow): PaymentAttempt {
  return {
    id: row.id,
    userId: row.user_id,
    provider: row.provider,
    phone: row.phone,
    status: row.status,
    createdAt: row.created_at,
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
            school_name: input.schoolName ?? null,
            school_code_id: input.schoolCodeId ?? null,
          })
          .select('*')
          .single<ProfileRow>()
        const row = assertOk(result)
        if (!row) throw new Error('Supabase error: profile insert returned no row')
        return toStoredUser(row)
      },
    },
    schoolCodes: {
      async findActiveByCode(code) {
        const result = await db
          .from('school_access_codes')
          .select('*')
          .eq('code', code.toUpperCase())
          .eq('active', true)
          .maybeSingle<SchoolCodeRow>()
        const row = assertOk(result)
        if (!row) return null
        if (row.expires_at && new Date(row.expires_at) <= new Date()) return null
        const countResult = await db
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('school_code_id', row.id)
        if (countResult.error) throw new Error(`Supabase error: ${countResult.error.message}`)
        const count = countResult.count ?? 0
        if (row.max_uses !== null && count >= row.max_uses) return null
        return { ...toSchoolAccessCode(row), usedCount: count }
      },
      async create(schoolName, code, options = {}) {
        const result = await db
          .from('school_access_codes')
          .insert({
            school_name: schoolName,
            code,
            expires_at: options.expiresAt ?? null,
            max_uses: options.maxUses ?? null,
          })
          .select('*')
          .single<SchoolCodeRow>()
        const row = assertOk(result)
        if (!row) throw new Error('Supabase error: school code insert returned no row')
        return toSchoolAccessCode(row)
      },
      async listBySchool(schoolName) {
        const result = await db
          .from('school_access_codes')
          .select('*')
          .eq('school_name', schoolName)
          .order('created_at', { ascending: false })
        const rows = assertOk(result)
        if (!rows) return []
        return Promise.all(
          rows.map(async (row) => {
            const countResult = await db
              .from('profiles')
              .select('id', { count: 'exact', head: true })
              .eq('school_code_id', row.id)
            if (countResult.error) throw new Error(`Supabase error: ${countResult.error.message}`)
            const count = countResult.count ?? 0
            return { ...toSchoolAccessCode(row), usedCount: count }
          }),
        )
      },
      async deactivate(id) {
        const result = await db
          .from('school_access_codes')
          .update({ active: false })
          .eq('id', id)
          .select('*')
          .maybeSingle<SchoolCodeRow>()
        const row = assertOk(result)
        return row ? toSchoolAccessCode(row) : null
      },
    },
    access: {
      async getStatus(userId): Promise<AccessStatus> {
        const profileResult = await db
          .from('profiles')
          .select('school_code_id, paid_until, trial_ends_at')
          .eq('id', userId)
          .maybeSingle<{
            school_code_id: string | null
            paid_until: string | null
            trial_ends_at: string | null
          }>()
        const profile = assertOk(profileResult)
        if (!profile) throw new Error('Supabase error: profile not found while reading access')

        let schoolName: string | null = null
        if (profile.school_code_id) {
          const codeResult = await db
            .from('school_access_codes')
            .select('school_name, active, expires_at')
            .eq('id', profile.school_code_id)
            .maybeSingle<{
              school_name: string
              active: boolean
              expires_at: string | null
            }>()
          const code = assertOk(codeResult)
          if (code?.active) {
            const unexpired = !code.expires_at || new Date(code.expires_at) > new Date()
            if (unexpired) schoolName = code.school_name
          }
        }

        return {
          schoolName,
          paidUntil: profile.paid_until,
          trialEndsAt: profile.trial_ends_at,
        }
      },
      async startTrial(userId, trialEndsAt) {
        const result = await db
          .from('profiles')
          .update({ trial_ends_at: trialEndsAt })
          .eq('id', userId)
          .select('id')
          .maybeSingle<{ id: string }>()
        const row = assertOk(result)
        if (!row) throw new Error('Supabase error: profile not found while starting trial')
      },
      async assignSchoolCode(userId, codeId) {
        const result = await db
          .from('profiles')
          .update({ school_code_id: codeId })
          .eq('id', userId)
          .select('id')
          .maybeSingle<{ id: string }>()
        const row = assertOk(result)
        if (!row) throw new Error('Supabase error: profile not found while assigning school code')
      },
    },
    payments: {
      async create(userId, provider, phone) {
        const result = await db
          .from('student_payments')
          .insert({ id: randomUUID(), user_id: userId, provider, phone, status: 'pending' })
          .select('*')
          .single<PaymentRow>()
        if (
          result.error?.code === '23505' &&
          result.error.message.includes('student_payments_one_pending_per_user')
        ) {
          throw new PendingPaymentExistsError()
        }
        const row = assertOk(result)
        if (!row) throw new Error('Supabase error: payment insert returned no row')
        return toPaymentAttempt(row)
      },
      async findById(id, userId) {
        const result = await db
          .from('student_payments')
          .select('*')
          .eq('id', id)
          .eq('user_id', userId)
          .maybeSingle<PaymentRow>()
        const row = assertOk(result)
        return row ? toPaymentAttempt(row) : null
      },
      async findPending(userId) {
        const result = await db
          .from('student_payments')
          .select('*')
          .eq('user_id', userId)
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle<PaymentRow>()
        const row = assertOk(result)
        return row ? toPaymentAttempt(row) : null
      },
      async markFailed(id) {
        const result = await db
          .from('student_payments')
          .update({ status: 'failed' })
          .eq('id', id)
          .eq('status', 'pending')
        if (result.error) throw new Error(`Supabase error: ${result.error.message}`)
      },
      async complete(id) {
        const result = await db.rpc('complete_student_payment', {
          requested_payment_id: id,
        })
        const row = assertOk(
          result as {
            data: Array<PaymentRow & { paid_until: string }> | null
            error: { message: string } | null
          },
        )?.[0]
        return row
          ? {
              payment: toPaymentAttempt(row),
              paidUntil: row.paid_until,
            }
          : null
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
