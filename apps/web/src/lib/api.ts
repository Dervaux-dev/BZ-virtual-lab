import type {
  AuthResponse,
  Connection,
  Experiment,
  Item,
  ItemType,
  Subject,
  SubjectInfo,
  User,
} from './types'

const DEFAULT_API_BASE = import.meta.env.PROD
  ? 'https://bz-virtual-lab-rwanda.vercel.app/api'
  : '/api'
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.trim() || DEFAULT_API_BASE
const REQUEST_TIMEOUT_MS = 15000

let authToken: string | null = null

export function setAuthToken(token: string | null): void {
  authToken = token
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  }
  if (authToken) headers.Authorization = `Bearer ${authToken}`

  // A dead network can leave fetch pending for a long time; fail fast so the
  // UI can show an offline state instead of an endless loading screen.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(`${BASE}${path}`, {
      ...init,
      headers,
      signal: init.signal ?? controller.signal,
    })
  } catch (error) {
    throw new ApiError(
      error instanceof DOMException && error.name === 'AbortError'
        ? 'The server did not respond. Check your connection.'
        : 'You appear to be offline. Check your connection.',
      0,
    )
  } finally {
    clearTimeout(timer)
  }

  if (response.status === 204) return undefined as T

  const payload = (await response.json().catch(() => null)) as
    | { data?: T; error?: { message?: string } }
    | null

  if (!response.ok) {
    throw new ApiError(payload?.error?.message ?? `Request failed (${response.status})`, response.status)
  }

  if (payload === null) {
    // A 200 without a JSON body usually means a misrouted request (for example
    // an SPA fallback answering /api). Treat it as a transient outage, not as
    // a definitive "no access" answer.
    throw new ApiError('Unexpected server response. Check the API configuration.', 0)
  }

  return (payload?.data ?? payload) as T
}

export interface ExperimentPayload {
  name: string
  subject: Subject
  items: Item[]
  connections: Connection[]
}

export interface BillingStatus {
  hasAccess: boolean
  method: 'school' | 'trial' | 'subscription' | null
  schoolName: string | null
  paidUntil: string | null
  trialEndsAt: string | null
  onTrial: boolean
  trialDaysRemaining: number
  pendingPayment: PaymentSummary | null
}

export interface PaymentSummary {
  id: string
  provider: 'mtn' | 'airtel'
  status: 'pending' | 'successful' | 'failed'
  createdAt: string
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

export interface TeacherAccount {
  id: string
  name: string
  email: string
  role: 'teacher'
  subjects: Subject[]
  schoolName?: string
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

export interface StudentAccount {
  id: string
  name: string
  email: string
  role: 'student'
  subjects: Subject[]
  schoolName?: string
  createdAt: string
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

export interface ClassMemberProgress {
  studentId: string
  studentName: string
  studentEmail: string
  joinedAt: string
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

export interface ClassDetail {
  class: TeachingClass
  members: ClassMemberProgress[]
  assignments: ClassAssignment[]
  submissions: AssignmentSubmission[]
}

export interface StudentAssignment extends ClassAssignment {
  className: string
  teacherName: string
  submittedAt: string | null
  note: string | null
}

export const api = {
  register(input: {
    name: string
    email: string
    password: string
    schoolCode?: string
  }): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  login(input: { email: string; password: string }): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  me(): Promise<{ user: User }> {
    return request<{ user: User }>('/auth/me')
  },

  getBillingStatus(): Promise<BillingStatus> {
    return request<BillingStatus>('/billing/status')
  },

  applySchoolCode(code: string): Promise<BillingStatus> {
    return request<BillingStatus>('/billing/school-code', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
  },

  listSchoolCodes(): Promise<SchoolAccessCode[]> {
    return request<SchoolAccessCode[]>('/billing/admin/school-codes')
  },

  createSchoolCode(input: {
    expiresAt: string | null
    maxUses: number | null
  }): Promise<SchoolAccessCode> {
    return request<SchoolAccessCode>('/billing/admin/school-codes', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  deactivateSchoolCode(id: string): Promise<SchoolAccessCode> {
    return request<SchoolAccessCode>(
      `/billing/admin/school-codes/${encodeURIComponent(id)}/deactivate`,
      { method: 'POST' },
    )
  },

  listTeachers(): Promise<TeacherAccount[]> {
    return request<TeacherAccount[]>('/auth/teachers')
  },

  createTeacher(input: {
    name: string
    email: string
    password: string
    subjects: Subject[]
  }): Promise<{ user: TeacherAccount }> {
    return request<{ user: TeacherAccount }>('/auth/teacher', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  createFeedback(input: { message: string; rating: number }): Promise<Feedback> {
    return request<Feedback>('/feedback', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  listFeedback(): Promise<Feedback[]> {
    return request<Feedback[]>('/feedback')
  },

  updateFeedbackStatus(id: string, status: FeedbackStatus): Promise<Feedback> {
    return request<Feedback>(`/feedback/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    })
  },

  listClasses(): Promise<TeachingClass[]> {
    return request<TeachingClass[]>('/classes')
  },

  createClass(input: { name: string; subject: Subject }): Promise<TeachingClass> {
    return request<TeachingClass>('/classes', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  listSchoolStudents(): Promise<StudentAccount[]> {
    return request<StudentAccount[]>('/classes/students')
  },

  addStudentToClass(classId: string, studentId: string): Promise<ClassDetail> {
    return request<ClassDetail>(`/classes/${encodeURIComponent(classId)}/members`, {
      method: 'POST',
      body: JSON.stringify({ studentId }),
    })
  },

  getClassDetail(id: string): Promise<ClassDetail> {
    return request<ClassDetail>(`/classes/${encodeURIComponent(id)}`)
  },

  createAssignment(
    classId: string,
    input: { title: string; instructions: string; subject?: Subject; dueAt?: string | null },
  ): Promise<ClassAssignment> {
    return request<ClassAssignment>(`/classes/${encodeURIComponent(classId)}/assignments`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  listAssignments(): Promise<StudentAssignment[]> {
    return request<StudentAssignment[]>('/assignments')
  },

  submitAssignment(id: string, note: string): Promise<AssignmentSubmission> {
    return request<AssignmentSubmission>(`/assignments/${encodeURIComponent(id)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    })
  },

  recordLabRun(input: { subject: Subject; experimentName: string }): Promise<{ id: string }> {
    return request<{ id: string }>('/activity/runs', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  createMonthlyPayment(input: {
    provider: 'mtn' | 'airtel'
    phone: string
  }): Promise<{
    payment: PaymentSummary
    initiation: 'submitted' | 'existing' | 'rejected' | 'unknown'
    message: string
  }> {
    return request<{
      payment: PaymentSummary
      initiation: 'submitted' | 'existing' | 'rejected' | 'unknown'
      message: string
    }>('/billing/payments', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  checkPayment(id: string): Promise<{ payment: PaymentSummary; paidUntil: string | null }> {
    return request<{ payment: PaymentSummary; paidUntil: string | null }>(
      `/billing/payments/${encodeURIComponent(id)}`,
    )
  },

  getSubjects(): Promise<SubjectInfo[]> {
    return request<SubjectInfo[]>('/catalog/subjects')
  },

  getItems(subject: Subject): Promise<ItemType[]> {
    return request<ItemType[]>(`/catalog/items?subject=${encodeURIComponent(subject)}`)
  },

  listExperiments(): Promise<Experiment[]> {
    return request<Experiment[]>('/experiments')
  },

  getExperiment(id: string): Promise<Experiment> {
    return request<Experiment>(`/experiments/${id}`)
  },

  createExperiment(input: ExperimentPayload): Promise<Experiment> {
    return request<Experiment>('/experiments', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  updateExperiment(id: string, input: Partial<ExperimentPayload>): Promise<Experiment> {
    return request<Experiment>(`/experiments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  },

  deleteExperiment(id: string): Promise<void> {
    return request<void>(`/experiments/${id}`, { method: 'DELETE' })
  },
}
