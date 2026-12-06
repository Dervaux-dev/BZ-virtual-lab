import { create } from 'zustand'
import { api, ApiError, setAuthToken } from '../lib/api'
import type { User } from '../lib/types'
import { useExperiment } from './experiment'

const STORAGE_KEY = 'bz.session'

interface SessionState {
  user: User | null
  token: string | null
  isGuest: boolean
  loading: boolean
  error: string | null
  login(email: string, password: string): Promise<void>
  register(name: string, email: string, password: string, schoolCode?: string): Promise<void>
  continueGuest(): void
  logout(): void
  clearError(): void
}

function persist(user: User, token: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, token, isGuest: false }))
  } catch {
    // Private mode / blocked storage: the in-memory session still works.
  }
  setAuthToken(token)
}

function createGuestUser(): User {
  return {
    id: 'guest-local-user',
    name: 'Offline Guest',
    email: 'guest@offline.local',
    role: 'student',
    subjects: ['chemistry', 'biology', 'physics'],
    createdAt: new Date().toISOString(),
  }
}

function messageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return fallback
}

export const useSession = create<SessionState>((set) => ({
  user: null,
  token: null,
  isGuest: false,
  loading: false,
  error: null,

  async login(email, password) {
    set({ loading: true, error: null })
    try {
      const result = await api.login({ email, password })
      persist(result.user, result.token)
      set({ user: result.user, token: result.token, isGuest: false, loading: false })
    } catch (error) {
      set({ loading: false, error: messageFor(error, 'Login failed') })
      throw error
    }
  },

  async register(name, email, password, schoolCode) {
    set({ loading: true, error: null })
    try {
      const result = await api.register({ name, email, password, schoolCode })
      persist(result.user, result.token)
      set({ user: result.user, token: result.token, isGuest: false, loading: false })
    } catch (error) {
      set({ loading: false, error: messageFor(error, 'Registration failed') })
      throw error
    }
  },

  continueGuest() {
    const user = createGuestUser()
    // Persist the guest session so a reload while offline returns straight to
    // the lab instead of the sign-in screen.
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, token: null, isGuest: true }))
    } catch {
      // Storage can be blocked (private mode); guest mode still works for this tab.
    }
    setAuthToken(null)
    useExperiment.getState().newExperiment('chemistry')
    set({ user, token: null, isGuest: true, error: null })
  },

  logout() {
    localStorage.removeItem(STORAGE_KEY)
    setAuthToken(null)
    useExperiment.getState().newExperiment('chemistry')
    set({ user: null, token: null, isGuest: false, error: null })
  },

  clearError() {
    set({ error: null })
  },
}))

export function hydrateSession(): void {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return

  try {
    const parsed = JSON.parse(raw) as { user?: User; token?: string; isGuest?: boolean }
    if (parsed.user && parsed.token) {
      setAuthToken(parsed.token)
      useSession.setState({ user: parsed.user, token: parsed.token, isGuest: false })
    } else if (parsed.user && parsed.isGuest) {
      useSession.setState({ user: parsed.user, token: null, isGuest: true })
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY)
  }
}
