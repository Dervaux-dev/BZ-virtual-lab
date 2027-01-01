import { API_BASE_URL } from './apiConfig'

export interface FeedbackInput {
  message: string
  rating: number
}

async function request(token: string, path: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...init.headers,
    },
  })

  const payload = (await response.json().catch(() => null)) as
    | { data?: unknown; error?: { message?: string } }
    | null
  if (!response.ok) {
    throw new Error(payload?.error?.message || `Request failed (${response.status})`)
  }
  return payload?.data ?? payload
}

export const feedbackApi = {
  submit(token: string, input: FeedbackInput): Promise<unknown> {
    return request(token, '/feedback', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
}
