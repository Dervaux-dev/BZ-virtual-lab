import { create } from 'zustand'
import { api, ApiError, setAuthToken } from '../lib/api'
import type { User } from '../lib/types'
import { useExperiment } from './experiment'

const STORAGE_KEY = 'bz.session'

interface SessionState {
  user: User | null
  token: string | null
  loading: boolean
  error: string | null
  login(email: string, password: string): Promise<void>
  register(name: string, email: string, password: string): Promise<void>
  logout(): void
  clearError(): void
}

function persist(user: User, token: string): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, token }))
  setAuthToken(token)
}

function messageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return fallback
}

export const useSession = create<SessionState>((set) => ({
  user: null,
  token: null,
  loading: false,
  error: null,

  async login(email, password) {
    set({ loading: true, error: null })
    try {
      const result = await api.login({ email, password })
      persist(result.user, result.token)
      set({ user: result.user, token: result.token, loading: false })
    } catch (error) {
      set({ loading: false, error: messageFor(error, 'Login failed') })
      throw error
    }
  },

  async register(name, email, password) {
    set({ loading: true, error: null })
    try {
      const result = await api.register({ name, email, password })
      persist(result.user, result.token)
      set({ user: result.user, token: result.token, loading: false })
    } catch (error) {
      set({ loading: false, error: messageFor(error, 'Registration failed') })
      throw error
    }
  },

  logout() {
    localStorage.removeItem(STORAGE_KEY)
    setAuthToken(null)
    useExperiment.getState().newExperiment('chemistry')
    set({ user: null, token: null, error: null })
  },

  clearError() {
    set({ error: null })
  },
}))

export function hydrateSession(): void {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return

  try {
    const parsed = JSON.parse(raw) as { user?: User; token?: string }
    if (parsed.user && parsed.token) {
      setAuthToken(parsed.token)
      useSession.setState({ user: parsed.user, token: parsed.token })
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY)
  }
}
