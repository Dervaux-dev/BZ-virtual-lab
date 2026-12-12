import { randomUUID } from 'node:crypto'
import type { Experiment, StoredUser } from '../types/domain'
import { PendingPaymentExistsError } from './types'
import type {
  AccessStatus,
  CreateExperimentInput,
  CreateUserInput,
  DataStore,
  PaymentAttempt,
  PaymentProvider,
  SchoolAccessCode,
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
  }
}
