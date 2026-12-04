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

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.trim() || '/api'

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

  const response = await fetch(`${BASE}${path}`, { ...init, headers })

  if (response.status === 204) return undefined as T

  const payload = (await response.json().catch(() => null)) as
    | { data?: T; error?: { message?: string } }
    | null

  if (!response.ok) {
    throw new ApiError(payload?.error?.message ?? `Request failed (${response.status})`, response.status)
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
