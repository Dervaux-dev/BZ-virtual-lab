import { randomUUID } from 'node:crypto'
import type { Experiment, StoredUser } from '../types/domain'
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
  LabRun,
  PaymentAttempt,
  PaymentProvider,
  SchoolAccessCode,
  StudentAssignment,
  TeachingClass,
  UpdateExperimentInput,
} from './types'

function nowIso(): string {
  return new Date().toISOString()
}

export function createMemoryStore(): DataStore {
  const users = new Map<string, StoredUser>()
  const experiments = new Map<string, Experiment>()
  const schoolCodes = new Map<string, SchoolAccessCode>()
  const schoolCodesByCode = new Map<string, string>()
  const accessByUser = new Map<
    string,
    { schoolCodeId: string | null; paidUntil: string | null; trialEndsAt: string | null }
  >()
  const payments = new Map<string, PaymentAttempt>()
  const paidPayments = new Set<string>()
  const feedbacks = new Map<string, Feedback>()
  const classes = new Map<string, TeachingClass>()
  const classIdsByCode = new Map<string, string>()
  const memberships = new Map<string, Array<{ studentId: string; joinedAt: string }>>()
  const assignments = new Map<string, ClassAssignment>()
  const submissions = new Map<string, AssignmentSubmission>()
  const labRuns: LabRun[] = []

  const usersByEmail = new Map<string, string>()

  function buildClassDetail(classId: string): ClassDetail | null {
    const teachingClass = classes.get(classId)
    if (!teachingClass) return null
    const members = memberships.get(classId) ?? []
    const progress = members.flatMap((member) => {
      const user = users.get(member.studentId)
      if (!user) return []
      const runs = labRuns.filter(
        (run) =>
          run.userId === member.studentId &&
          run.subject === teachingClass.subject &&
          run.createdAt >= teachingClass.createdAt,
      )
      return [
        {
          studentId: user.id,
          studentName: user.name,
          studentEmail: user.email,
          joinedAt: member.joinedAt,
          labRuns: runs.length,
          lastActiveAt: runs.length ? runs[runs.length - 1].createdAt : null,
        },
      ]
    })
    const classAssignments = [...assignments.values()]
      .filter((assignment) => assignment.classId === classId)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    const assignmentIds = new Set(classAssignments.map((assignment) => assignment.id))
    return {
      class: teachingClass,
      members: progress.sort((left, right) =>
        left.studentName.localeCompare(right.studentName),
      ),
      assignments: classAssignments,
      submissions: [...submissions.values()].filter((submission) =>
        assignmentIds.has(submission.assignmentId),
      ),
    }
  }

  return {
    users: {
      async findByEmail(email) {
        const id = usersByEmail.get(email.toLowerCase())
        return id ? users.get(id) ?? null : null
      },
      async findById(id) {
        return users.get(id) ?? null
      },
      async listBySchool(schoolName, role) {
        return [...users.values()]
          .filter(
            (user) =>
              user.schoolName === schoolName && (role === undefined || user.role === role),
          )
          .sort((left, right) => left.name.localeCompare(right.name))
      },
      async setSchoolName(userId, schoolName) {
        const user = users.get(userId)
        if (!user) throw new Error('Cannot set school name for an unknown user')
        users.set(userId, { ...user, schoolName })
      },
      async create(input: CreateUserInput) {
        const user: StoredUser = {
          id: randomUUID(),
          name: input.name,
          email: input.email.toLowerCase(),
          passwordHash: input.passwordHash,
          role: input.role,
          subjects: input.subjects,
          schoolName: input.schoolName,
          createdAt: nowIso(),
        }
        users.set(user.id, user)
        usersByEmail.set(user.email, user.id)
        accessByUser.set(user.id, {
          schoolCodeId: input.schoolCodeId ?? null,
          paidUntil: null,
          trialEndsAt: null,
        })
        return user
      },
    },
    schoolCodes: {
      async findActiveByCode(code) {
        const id = schoolCodesByCode.get(code.toUpperCase())
        const schoolCode = id ? schoolCodes.get(id) : null
        if (!schoolCode?.active) return null
        if (schoolCode.expiresAt && new Date(schoolCode.expiresAt) <= new Date()) return null
        const usedCount = [...accessByUser.values()].filter(
          (access) => access.schoolCodeId === schoolCode.id,
        ).length
        if (schoolCode.maxUses !== null && usedCount >= schoolCode.maxUses) return null
        return { ...schoolCode, usedCount }
      },
      async create(schoolName, code, options = {}) {
        const schoolCode: SchoolAccessCode = {
          id: randomUUID(),
          code,
          schoolName,
          active: true,
          expiresAt: options.expiresAt ?? null,
          maxUses: options.maxUses ?? null,
          usedCount: 0,
          createdAt: nowIso(),
        }
        schoolCodes.set(schoolCode.id, schoolCode)
        schoolCodesByCode.set(code.toUpperCase(), schoolCode.id)
        return schoolCode
      },
      async listBySchool(schoolName) {
        return [...schoolCodes.values()]
          .filter((code) => code.schoolName === schoolName)
          .map((code) => ({
            ...code,
            usedCount: [...accessByUser.values()].filter((access) => access.schoolCodeId === code.id).length,
          }))
          .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      },
      async deactivate(id) {
        const schoolCode = schoolCodes.get(id)
        if (!schoolCode) return null
        const updated = { ...schoolCode, active: false }
        schoolCodes.set(id, updated)
        return updated
      },
    },
    access: {
      async getStatus(userId): Promise<AccessStatus> {
        const access = accessByUser.get(userId)
        const schoolCode = access?.schoolCodeId ? schoolCodes.get(access.schoolCodeId) : null
        const validSchoolCode =
          schoolCode?.active &&
          (!schoolCode.expiresAt || new Date(schoolCode.expiresAt) > new Date())
        return {
          schoolName: validSchoolCode && schoolCode ? schoolCode.schoolName : null,
          paidUntil: access?.paidUntil ?? null,
          trialEndsAt: access?.trialEndsAt ?? null,
        }
      },
      async assignSchoolCode(userId, codeId) {
        const access = accessByUser.get(userId)
        if (!access) throw new Error('Cannot assign school access to an unknown user')
        access.schoolCodeId = codeId
      },
      async startTrial(userId, trialEndsAt) {
        const access = accessByUser.get(userId)
        if (!access) throw new Error('Cannot start a trial for an unknown user')
        access.trialEndsAt = trialEndsAt
      },
    },
    payments: {
      async create(userId, provider: PaymentProvider, phone) {
        const hasPendingPayment = [...payments.values()].some(
          (payment) => payment.userId === userId && payment.status === 'pending',
        )
        if (hasPendingPayment) {
          throw new PendingPaymentExistsError()
        }
        const payment: PaymentAttempt = {
          id: randomUUID(),
          userId,
          provider,
          phone,
          status: 'pending',
          createdAt: nowIso(),
        }
        payments.set(payment.id, payment)
        return payment
      },
      async findById(id, userId) {
        const payment = payments.get(id)
        return payment?.userId === userId ? payment : null
      },
      async findPending(userId) {
        return [...payments.values()]
          .filter((payment) => payment.userId === userId && payment.status === 'pending')
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null
      },
      async markFailed(id) {
        const payment = payments.get(id)
        if (payment?.status === 'pending') payments.set(id, { ...payment, status: 'failed' })
      },
      async complete(id) {
        const payment = payments.get(id)
        if (!payment || payment.status === 'failed') return null
        if (!paidPayments.has(id)) {
          const access = accessByUser.get(payment.userId)
          if (!access) throw new Error('Cannot activate subscription for an unknown user')
          const now = new Date()
          const currentEnd = access.paidUntil && new Date(access.paidUntil) > now
            ? new Date(access.paidUntil)
            : now
          const nextEnd = new Date(currentEnd)
          const targetMonth = nextEnd.getUTCMonth() + 1
          const targetYear = nextEnd.getUTCFullYear() + Math.floor(targetMonth / 12)
          const targetMonthIndex = targetMonth % 12
          const day = nextEnd.getUTCDate()
          nextEnd.setUTCDate(1)
          nextEnd.setUTCFullYear(targetYear, targetMonthIndex, 1)
          const lastDay = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate()
          nextEnd.setUTCDate(Math.min(day, lastDay))
          access.paidUntil = nextEnd.toISOString()
          paidPayments.add(id)
          payments.set(id, { ...payment, status: 'successful' })
        }
        const access = accessByUser.get(payment.userId)
        if (!access?.paidUntil) throw new Error('Successful payment has no subscription end date')
        return { payment: payments.get(id)!, paidUntil: access.paidUntil }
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
    feedback: {
      async create(userId, input) {
        const feedback: Feedback = {
          id: randomUUID(),
          userId,
          message: input.message,
          rating: input.rating,
          status: 'open',
          createdAt: nowIso(),
          correctedAt: null,
        }
        feedbacks.set(feedback.id, feedback)
        return feedback
      },
      async list() {
        return [...feedbacks.values()].sort(
          (a, b) => b.createdAt.localeCompare(a.createdAt),
        )
      },
      async updateStatus(id, status) {
        const feedback = feedbacks.get(id)
        if (!feedback) return null
        const updated: Feedback = {
          ...feedback,
          status,
          correctedAt: status === 'corrected' ? nowIso() : feedback.correctedAt,
        }
        feedbacks.set(id, updated)
        return updated
      },
    },
    classes: {
      async create(input: CreateClassInput) {
        const teachingClass: TeachingClass = {
          id: randomUUID(),
          schoolName: input.schoolName,
          name: input.name,
          subject: input.subject,
          teacherId: input.teacherId,
          teacherName: input.teacherName,
          joinCode: input.joinCode,
          createdAt: nowIso(),
        }
        classes.set(teachingClass.id, teachingClass)
        classIdsByCode.set(teachingClass.joinCode.toUpperCase(), teachingClass.id)
        memberships.set(teachingClass.id, [])
        return teachingClass
      },
      async findById(id) {
        return classes.get(id) ?? null
      },
      async findByJoinCode(code) {
        const id = classIdsByCode.get(code.trim().toUpperCase())
        return id ? classes.get(id) ?? null : null
      },
      async listByTeacher(teacherId) {
        return [...classes.values()]
          .filter((teachingClass) => teachingClass.teacherId === teacherId)
          .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      },
      async listByStudent(studentId) {
        const classIds = new Set(
          [...memberships.entries()]
            .filter(([, members]) => members.some((member) => member.studentId === studentId))
            .map(([classId]) => classId),
        )
        return [...classes.values()]
          .filter((teachingClass) => classIds.has(teachingClass.id))
          .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      },
      async isMember(classId, studentId) {
        return (memberships.get(classId) ?? []).some((member) => member.studentId === studentId)
      },
      async addMember(classId, studentId) {
        const members = memberships.get(classId) ?? []
        if (members.some((member) => member.studentId === studentId)) return
        members.push({ studentId, joinedAt: nowIso() })
        memberships.set(classId, members)
      },
      async detail(classId) {
        return buildClassDetail(classId)
      },
    },
    assignments: {
      async create(input: CreateAssignmentInput) {
        const assignment: ClassAssignment = {
          id: randomUUID(),
          classId: input.classId,
          teacherId: input.teacherId,
          title: input.title,
          instructions: input.instructions,
          subject: input.subject,
          dueAt: input.dueAt,
          createdAt: nowIso(),
        }
        assignments.set(assignment.id, assignment)
        return assignment
      },
      async findById(id) {
        return assignments.get(id) ?? null
      },
      async listForStudent(studentId) {
        const classIds = new Set(
          [...memberships.entries()]
            .filter(([, members]) => members.some((member) => member.studentId === studentId))
            .map(([classId]) => classId),
        )
        return [...assignments.values()]
          .filter((assignment) => classIds.has(assignment.classId))
          .flatMap((assignment) => {
            const teachingClass = classes.get(assignment.classId)
            if (!teachingClass) return []
            const submission = submissions.get(`${assignment.id}:${studentId}`)
            const studentAssignment: StudentAssignment = {
              ...assignment,
              className: teachingClass.name,
              teacherName: teachingClass.teacherName,
              submittedAt: submission?.submittedAt ?? null,
              note: submission?.note ?? null,
            }
            return [studentAssignment]
          })
          .sort((left, right) => {
            if (left.submittedAt === null && right.submittedAt !== null) return -1
            if (left.submittedAt !== null && right.submittedAt === null) return 1
            return (left.dueAt ?? left.createdAt).localeCompare(right.dueAt ?? right.createdAt)
          })
      },
      async submit(assignmentId, studentId, note) {
        const submission: AssignmentSubmission = {
          assignmentId,
          studentId,
          submittedAt: nowIso(),
          note,
        }
        submissions.set(`${assignmentId}:${studentId}`, submission)
        return submission
      },
    },
    activity: {
      async recordRun(userId, subject, experimentName) {
        const run: LabRun = {
          id: randomUUID(),
          userId,
          subject,
          experimentName,
          createdAt: nowIso(),
        }
        labRuns.push(run)
        return run
      },
      async hasRunSince(userId, subject, since) {
        return labRuns.some(
          (run) => run.userId === userId && run.subject === subject && run.createdAt >= since,
        )
      },
    },
  }
}
