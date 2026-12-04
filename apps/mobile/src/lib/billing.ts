import { API_BASE_URL } from './apiConfig'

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

async function request<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...init.headers,
    },
  })

  const payload = (await response.json().catch(() => null)) as
    | { data?: T; error?: { message?: string } }
    | null
  if (!response.ok) {
    throw new Error(payload?.error?.message || `Request failed (${response.status})`)
  }
  return (payload?.data ?? payload) as T
}

export const billingApi = {
  getStatus(token: string): Promise<BillingStatus> {
    return request<BillingStatus>(token, '/billing/status')
  },

  applySchoolCode(token: string, code: string): Promise<BillingStatus> {
    return request<BillingStatus>(token, '/billing/school-code', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
  },

  createPayment(
    token: string,
    input: { provider: 'mtn' | 'airtel'; phone: string },
  ): Promise<{
    payment: PaymentSummary
    initiation: 'submitted' | 'existing' | 'rejected' | 'unknown'
    message: string
  }> {
    return request(token, '/billing/payments', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  checkPayment(
    token: string,
    id: string,
  ): Promise<{ payment: PaymentSummary; paidUntil: string | null }> {
    return request(token, `/billing/payments/${encodeURIComponent(id)}`)
  },
}
