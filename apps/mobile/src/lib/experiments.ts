import type { Connection, Experiment, Item, Subject } from '@bz/core'
import { API_BASE_URL } from './apiConfig'

interface ExperimentPayload {
  name: string
  subject: Subject
  items: Item[]
  connections: Connection[]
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
  if (payload === null) {
    throw new Error('Unexpected server response. Check the API configuration.')
  }
  return (payload.data ?? payload) as T
}

export const experimentsApi = {
  list(token: string): Promise<Experiment[]> {
    return request<Experiment[]>(token, '/experiments')
  },

  create(token: string, experiment: ExperimentPayload): Promise<Experiment> {
    return request<Experiment>(token, '/experiments', {
      method: 'POST',
      body: JSON.stringify(experiment),
    })
  },

  update(token: string, id: string, experiment: ExperimentPayload): Promise<Experiment> {
    return request<Experiment>(token, `/experiments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(experiment),
    })
  },
}
