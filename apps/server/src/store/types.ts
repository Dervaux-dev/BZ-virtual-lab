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

export type FeedbackStatus = 'open' | 'corrected' | 'dismissed'

export interface Feedback {
  id: string
  userId: string
  message: string
  rating: number
  status: FeedbackStatus
  createdAt: string
  correctedAt: string | null
}

export interface AccessStatus {
  schoolName: string | null
  paidUntil: string | null
  trialEndsAt: string | null
}

export interface TeachingClass {
  id: string
  schoolName: string
  name: string
  subject: Subject
  teacherId: string
  teacherName: string
  joinCode: string
  createdAt: string
}

export interface ClassMember {
  studentId: string
  studentName: string
  studentEmail: string
  joinedAt: string
}

export interface ClassMemberProgress extends ClassMember {
  labRuns: number
  lastActiveAt: string | null
}

export interface ClassAssignment {
  id: string
  classId: string
  teacherId: string
  title: string
  instructions: string
  subject: Subject
  dueAt: string | null
  createdAt: string
}

export interface AssignmentSubmission {
  assignmentId: string
  studentId: string
  submittedAt: string
  note: string
}

export interface StudentAssignment extends ClassAssignment {
  className: string
  teacherName: string
  submittedAt: string | null
  note: string | null
}

export interface LabRun {
  id: string
  userId: string
  subject: Subject
  experimentName: string
  createdAt: string
}

export interface ClassDetail {
  class: TeachingClass
  members: ClassMemberProgress[]
  assignments: ClassAssignment[]
  submissions: AssignmentSubmission[]
}

export interface CreateClassInput {
  schoolName: string
  name: string
  subject: Subject
  teacherId: string
  teacherName: string
  joinCode: string
}

export interface CreateAssignmentInput {
  classId: string
  teacherId: string
  title: string
  instructions: string
  subject: Subject
  dueAt: string | null
}

export interface TeachingClass {
  id: string
  schoolName: string
  name: string
  subject: Subject
  teacherId: string
  teacherName: string
  joinCode: string
  createdAt: string
}

export interface ClassMember {
  studentId: string
  studentName: string
  studentEmail: string
  joinedAt: string
}

export interface ClassMemberProgress extends ClassMember {
  labRuns: number
  lastActiveAt: string | null
}

export interface ClassAssignment {
  id: string
  classId: string
  teacherId: string
  title: string
  instructions: string
  subject: Subject
  dueAt: string | null
  createdAt: string
}

export interface AssignmentSubmission {
  assignmentId: string
  studentId: string
  submittedAt: string
  note: string
}

export interface StudentAssignment extends ClassAssignment {
  className: string
  teacherName: string
  submittedAt: string | null
  note: string | null
}

export interface LabRun {
  id: string
  userId: string
  subject: Subject
  experimentName: string
  createdAt: string
}

export interface ClassDetail {
  class: TeachingClass
  members: ClassMemberProgress[]
  assignments: ClassAssignment[]
  submissions: AssignmentSubmission[]
}

export interface CreateClassInput {
  schoolName: string
  name: string
  subject: Subject
  teacherId: string
  teacherName: string
  joinCode: string
}

export interface CreateAssignmentInput {
  classId: string
  teacherId: string
  title: string
  instructions: string
  subject: Subject
  dueAt: string | null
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
    listBySchool(schoolName: string, role?: UserRole): Promise<StoredUser[]>
    setSchoolName(userId: string, schoolName: string): Promise<void>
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
  feedback: {
    create(userId: string, input: { message: string; rating: number }): Promise<Feedback>
    list(): Promise<Feedback[]>
    updateStatus(id: string, status: FeedbackStatus): Promise<Feedback | null>
  }
  classes: {
    create(input: CreateClassInput): Promise<TeachingClass>
    findById(id: string): Promise<TeachingClass | null>
    findByJoinCode(code: string): Promise<TeachingClass | null>
    listByTeacher(teacherId: string): Promise<TeachingClass[]>
    listByStudent(studentId: string): Promise<TeachingClass[]>
    isMember(classId: string, studentId: string): Promise<boolean>
    addMember(classId: string, studentId: string): Promise<void>
    detail(classId: string): Promise<ClassDetail | null>
  }
  assignments: {
    create(input: CreateAssignmentInput): Promise<ClassAssignment>
    findById(id: string): Promise<ClassAssignment | null>
    listForStudent(studentId: string): Promise<StudentAssignment[]>
    submit(assignmentId: string, studentId: string, note: string): Promise<AssignmentSubmission>
  }
  activity: {
    recordRun(userId: string, subject: Subject, experimentName: string): Promise<LabRun>
    hasRunSince(userId: string, subject: Subject, since: string): Promise<boolean>
  }
}
