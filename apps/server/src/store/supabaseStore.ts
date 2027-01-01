import { getSupabaseAdmin } from '../lib/supabase'
import type { Connection, Experiment, Item, Subject, StoredUser, UserRole } from '../types/domain'
import { PendingPaymentExistsError } from './types'
import type {
  AccessStatus,
  AssignmentSubmission,
  ClassAssignment,
  ClassDetail,
  CreateAssignmentInput,
  CreateClassInput,
  CreateExperimentInput,
  CreateUserInput,
  DataStore,
  Feedback,
  FeedbackStatus,
  LabRun,
  PaymentAttempt,
  PaymentProvider,
  PaymentStatus,
  SchoolAccessCode,
  StudentAssignment,
  TeachingClass,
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

interface FeedbackRow {
  id: string
  user_id: string
  message: string
  rating: number
  status: FeedbackStatus
  created_at: string
  corrected_at: string | null
}

interface TeachingClassRow {
  id: string
  school_name: string
  name: string
  subject: Subject
  teacher_id: string
  teacher_name: string
  join_code: string
  created_at: string
}

interface AssignmentRow {
  id: string
  class_id: string
  teacher_id: string
  title: string
  instructions: string
  subject: Subject
  due_at: string | null
  created_at: string
}

interface SubmissionRow {
  assignment_id: string
  student_id: string
  submitted_at: string
  note: string
}

interface LabRunRow {
  id: string
  user_id: string
  subject: Subject
  experiment_name: string
  created_at: string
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

function toFeedback(row: FeedbackRow): Feedback {
  return {
    id: row.id,
    userId: row.user_id,
    message: row.message,
    rating: row.rating,
    status: row.status,
    createdAt: row.created_at,
    correctedAt: row.corrected_at,
  }
}

function toTeachingClass(row: TeachingClassRow): TeachingClass {
  return {
    id: row.id,
    schoolName: row.school_name,
    name: row.name,
    subject: row.subject,
    teacherId: row.teacher_id,
    teacherName: row.teacher_name,
    joinCode: row.join_code,
    createdAt: row.created_at,
  }
}

function toAssignment(row: AssignmentRow): ClassAssignment {
  return {
    id: row.id,
    classId: row.class_id,
    teacherId: row.teacher_id,
    title: row.title,
    instructions: row.instructions,
    subject: row.subject,
    dueAt: row.due_at,
    createdAt: row.created_at,
  }
}

function toSubmission(row: SubmissionRow): AssignmentSubmission {
  return {
    assignmentId: row.assignment_id,
    studentId: row.student_id,
    submittedAt: row.submitted_at,
    note: row.note,
  }
}

function toLabRun(row: LabRunRow): LabRun {
  return {
    id: row.id,
    userId: row.user_id,
    subject: row.subject,
    experimentName: row.experiment_name,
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
      async listBySchool(schoolName, role) {
        let query = db.from('profiles').select('*').eq('school_name', schoolName)
        if (role) query = query.eq('role', role)
        const result = await query.order('name', { ascending: true })
        return (assertOk(result) ?? []).map(toStoredUser)
      },
      async setSchoolName(userId, schoolName) {
        const result = await db
          .from('profiles')
          .update({ school_name: schoolName })
          .eq('id', userId)
          .select('id')
          .maybeSingle<{ id: string }>()
        assertOk(result)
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
    feedback: {
      async create(userId, input) {
        const result = await db
          .from('student_feedback')
          .insert({
            id: randomUUID(),
            user_id: userId,
            message: input.message,
            rating: input.rating,
            status: 'open',
          })
          .select('*')
          .single<FeedbackRow>()
        const row = assertOk(result)
        if (!row) throw new Error('Supabase error: feedback insert returned no row')
        return toFeedback(row)
      },
      async list() {
        const result = await db
          .from('student_feedback')
          .select('*')
          .order('created_at', { ascending: false })
        return (assertOk(result) ?? []).map(toFeedback)
      },
      async updateStatus(id, status) {
        const payload: Record<string, unknown> = { status }
        if (status === 'corrected') payload.corrected_at = new Date().toISOString()

        const result = await db
          .from('student_feedback')
          .update(payload)
          .eq('id', id)
          .select('*')
          .maybeSingle<FeedbackRow>()
        const row = assertOk(result)
        return row ? toFeedback(row) : null
      },
    },
    classes: {
      async create(input: CreateClassInput) {
        const result = await db
          .from('teaching_classes')
          .insert({
            school_name: input.schoolName,
            name: input.name,
            subject: input.subject,
            teacher_id: input.teacherId,
            teacher_name: input.teacherName,
            join_code: input.joinCode,
          })
          .select('*')
          .single<TeachingClassRow>()
        const row = assertOk(result)
        if (!row) throw new Error('Supabase error: class insert returned no row')
        return toTeachingClass(row)
      },
      async findById(id) {
        const result = await db
          .from('teaching_classes')
          .select('*')
          .eq('id', id)
          .maybeSingle<TeachingClassRow>()
        const row = assertOk(result)
        return row ? toTeachingClass(row) : null
      },
      async findByJoinCode(code) {
        const result = await db
          .from('teaching_classes')
          .select('*')
          .eq('join_code', code.trim().toUpperCase())
          .maybeSingle<TeachingClassRow>()
        const row = assertOk(result)
        return row ? toTeachingClass(row) : null
      },
      async listByTeacher(teacherId) {
        const result = await db
          .from('teaching_classes')
          .select('*')
          .eq('teacher_id', teacherId)
          .order('created_at', { ascending: false })
        return (assertOk(result) ?? []).map(toTeachingClass)
      },
      async listByStudent(studentId) {
        const memberResult = await db
          .from('class_members')
          .select('class_id')
          .eq('student_id', studentId)
        const classIds = (assertOk(memberResult) ?? []).map(
          (row: { class_id: string }) => row.class_id,
        )
        if (classIds.length === 0) return []
        const result = await db
          .from('teaching_classes')
          .select('*')
          .in('id', classIds)
          .order('created_at', { ascending: false })
        return (assertOk(result) ?? []).map(toTeachingClass)
      },
      async isMember(classId, studentId) {
        const result = await db
          .from('class_members')
          .select('class_id')
          .eq('class_id', classId)
          .eq('student_id', studentId)
          .maybeSingle<{ class_id: string }>()
        return assertOk(result) !== null
      },
      async addMember(classId, studentId) {
        const result = await db.from('class_members').upsert(
          { class_id: classId, student_id: studentId },
          { onConflict: 'class_id,student_id', ignoreDuplicates: true },
        )
        if (result.error) throw new Error(`Supabase error: ${result.error.message}`)
      },
      async detail(classId): Promise<ClassDetail | null> {
        const classResult = await db
          .from('teaching_classes')
          .select('*')
          .eq('id', classId)
          .maybeSingle<TeachingClassRow>()
        const classRow = assertOk(classResult)
        if (!classRow) return null
        const teachingClass = toTeachingClass(classRow)

        const membersResult = await db
          .from('class_members')
          .select('student_id, joined_at')
          .eq('class_id', classId)
        const memberRows =
          assertOk(membersResult) ?? ([] as Array<{ student_id: string; joined_at: string }>)
        const userIds = memberRows.map((row) => row.student_id)

        const profilesResult = userIds.length
          ? await db.from('profiles').select('id, name, email').in('id', userIds)
          : { data: [], error: null }
        const profiles = assertOk(profilesResult) ?? []
        const profileById = new Map(
          profiles.map((profile: { id: string; name: string; email: string }) => [
            profile.id,
            profile,
          ]),
        )

        const assignmentsResult = await db
          .from('class_assignments')
          .select('*')
          .eq('class_id', classId)
          .order('created_at', { ascending: false })
        const assignmentRows = (assertOk(assignmentsResult) ?? []) as AssignmentRow[]
        const assignmentIds = assignmentRows.map((row) => row.id)

        const submissionsResult = assignmentIds.length
          ? await db.from('assignment_submissions').select('*').in('assignment_id', assignmentIds)
          : { data: [], error: null }
        const submissions = (assertOk(submissionsResult) ?? []).map(toSubmission)

        const runsResult = userIds.length
          ? await db
              .from('lab_runs')
              .select('user_id, created_at')
              .eq('subject', teachingClass.subject)
              .gte('created_at', teachingClass.createdAt)
              .in('user_id', userIds)
          : { data: [], error: null }
        const runs =
          assertOk(runsResult) ?? ([] as Array<{ user_id: string; created_at: string }>)
        const runStats = new Map<string, { count: number; last: string | null }>()
        for (const run of runs) {
          const current = runStats.get(run.user_id) ?? { count: 0, last: null }
          current.count += 1
          if (!current.last || run.created_at > current.last) current.last = run.created_at
          runStats.set(run.user_id, current)
        }

        return {
          class: teachingClass,
          members: memberRows
            .map((row) => {
              const profile = profileById.get(row.student_id)
              if (!profile) return null
              const stats = runStats.get(row.student_id)
              return {
                studentId: profile.id,
                studentName: profile.name,
                studentEmail: profile.email,
                joinedAt: row.joined_at,
                labRuns: stats?.count ?? 0,
                lastActiveAt: stats?.last ?? null,
              }
            })
            .filter((member): member is NonNullable<typeof member> => member !== null)
            .sort((left, right) => left.studentName.localeCompare(right.studentName)),
          assignments: assignmentRows.map(toAssignment),
          submissions,
        }
      },
    },
    assignments: {
      async create(input: CreateAssignmentInput) {
        const result = await db
          .from('class_assignments')
          .insert({
            class_id: input.classId,
            teacher_id: input.teacherId,
            title: input.title,
            instructions: input.instructions,
            subject: input.subject,
            due_at: input.dueAt,
          })
          .select('*')
          .single<AssignmentRow>()
        const row = assertOk(result)
        if (!row) throw new Error('Supabase error: assignment insert returned no row')
        return toAssignment(row)
      },
      async findById(id) {
        const result = await db
          .from('class_assignments')
          .select('*')
          .eq('id', id)
          .maybeSingle<AssignmentRow>()
        const row = assertOk(result)
        return row ? toAssignment(row) : null
      },
      async listForStudent(studentId): Promise<StudentAssignment[]> {
        const memberResult = await db
          .from('class_members')
          .select('class_id')
          .eq('student_id', studentId)
        const classIds = (assertOk(memberResult) ?? []).map(
          (row: { class_id: string }) => row.class_id,
        )
        if (classIds.length === 0) return []

        const classesResult = await db.from('teaching_classes').select('*').in('id', classIds)
        const classes = (assertOk(classesResult) ?? []).map(toTeachingClass)
        const classById = new Map(classes.map((teachingClass) => [teachingClass.id, teachingClass]))

        const assignmentsResult = await db
          .from('class_assignments')
          .select('*')
          .in('class_id', classIds)
        const assignmentRows = (assertOk(assignmentsResult) ?? []) as AssignmentRow[]
        const assignmentIds = assignmentRows.map((row) => row.id)

        const submissionsResult = assignmentIds.length
          ? await db
              .from('assignment_submissions')
              .select('*')
              .eq('student_id', studentId)
              .in('assignment_id', assignmentIds)
          : { data: [], error: null }
        const submissions = (assertOk(submissionsResult) ?? []).map(toSubmission)
        const submissionByAssignment = new Map(
          submissions.map((submission) => [submission.assignmentId, submission]),
        )

        return assignmentRows
          .map((row) => {
            const teachingClass = classById.get(row.class_id)
            const submission = submissionByAssignment.get(row.id)
            return {
              ...toAssignment(row),
              className: teachingClass?.name ?? '',
              teacherName: teachingClass?.teacherName ?? '',
              submittedAt: submission?.submittedAt ?? null,
              note: submission?.note ?? null,
            } satisfies StudentAssignment
          })
          .sort((left, right) => {
            if (left.submittedAt === null && right.submittedAt !== null) return -1
            if (left.submittedAt !== null && right.submittedAt === null) return 1
            return (left.dueAt ?? left.createdAt).localeCompare(right.dueAt ?? right.createdAt)
          })
      },
      async submit(assignmentId, studentId, note) {
        const result = await db
          .from('assignment_submissions')
          .upsert(
            {
              assignment_id: assignmentId,
              student_id: studentId,
              submitted_at: new Date().toISOString(),
              note,
            },
            { onConflict: 'assignment_id,student_id' },
          )
          .select('*')
          .single<SubmissionRow>()
        const row = assertOk(result)
        if (!row) throw new Error('Supabase error: submission upsert returned no row')
        return toSubmission(row)
      },
    },
    activity: {
      async recordRun(userId, subject, experimentName) {
        const result = await db
          .from('lab_runs')
          .insert({
            user_id: userId,
            subject,
            experiment_name: experimentName,
          })
          .select('*')
          .single<LabRunRow>()
        const row = assertOk(result)
        if (!row) throw new Error('Supabase error: lab run insert returned no row')
        return toLabRun(row)
      },
      async hasRunSince(userId, subject, since) {
        const result = await db
          .from('lab_runs')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('subject', subject)
          .gte('created_at', since)
        if (result.error) throw new Error(`Supabase error: ${result.error.message}`)
        return (result.count ?? 0) > 0
      },
    },
  }
}
