import type { Connection, Experiment, Item, StoredUser, Subject, UserRole } from '../types/domain'

export type PaymentProvider = 'mtn' | 'airtel'
export type PaymentStatus = 'pending' | 'successful' | 'failed'

export class PendingPaymentExistsError extends Error {
  constructor() {
    super('A payment is already pending for this user')
    this.name = 'PendingPaymentExistsError'
  }
}

export interface SchoolAccessCode {
  id: string
  code: string
  schoolName: string
  active: boolean
  expiresAt: string | null
  maxUses: number | null
  usedCount: number
  createdAt: string
}

export interface PaymentAttempt {
  id: string
  userId: string
  provider: PaymentProvider
  phone: string
  status: PaymentStatus
  createdAt: string
}

export interface AccessStatus {
  schoolName: string | null
  paidUntil: string | null
  trialEndsAt: string | null
}

export interface CreateUserInput {
  name: string
  email: string
  passwordHash: string
  role: UserRole
  subjects: Subject[]
  schoolName?: string
  schoolCodeId?: string | null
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
  schoolCodes: {
    findActiveByCode(code: string): Promise<SchoolAccessCode | null>
    create(
      schoolName: string,
      code: string,
      options?: { expiresAt?: string | null; maxUses?: number | null },
    ): Promise<SchoolAccessCode>
    listBySchool(schoolName: string): Promise<SchoolAccessCode[]>
    deactivate(id: string): Promise<SchoolAccessCode | null>
  }
  access: {
    getStatus(userId: string): Promise<AccessStatus>
    assignSchoolCode(userId: string, codeId: string): Promise<void>
    startTrial(userId: string, trialEndsAt: string): Promise<void>
  }
  payments: {
    create(userId: string, provider: PaymentProvider, phone: string): Promise<PaymentAttempt>
    findById(id: string, userId: string): Promise<PaymentAttempt | null>
    findPending(userId: string): Promise<PaymentAttempt | null>
    markFailed(id: string): Promise<void>
    complete(id: string): Promise<{ payment: PaymentAttempt; paidUntil: string } | null>
  }
  experiments: {
    listByOwner(ownerId: string): Promise<Experiment[]>
    findById(id: string, ownerId: string): Promise<Experiment | null>
    create(ownerId: string, input: CreateExperimentInput): Promise<Experiment>
    update(id: string, ownerId: string, patch: UpdateExperimentInput): Promise<Experiment | null>
    remove(id: string, ownerId: string): Promise<boolean>
  }
}
