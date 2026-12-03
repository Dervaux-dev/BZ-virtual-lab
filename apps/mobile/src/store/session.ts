import { create } from 'zustand'
import * as SecureStore from 'expo-secure-store'
import type { User } from '@bz/core'
import { API_BASE_URL } from '../lib/apiConfig'

const SESSION_KEY = 'bz.mobile.session'
const GUEST_KEY = 'bz.mobile.guest'

interface SessionState {
  user: User | null
  token: string | null
  isGuest: boolean
  hydrated: boolean
  loading: boolean
  error: string | null
  login(email: string, password: string): Promise<void>
  register(name: string, email: string, password: string, schoolCode?: string): Promise<void>
  continueOffline(): Promise<void>
  logout(): Promise<void>
  clearError(): void
  hydrate(): Promise<void>
}

function createGuestUser(): User {
  return {
    id: 'guest-local-user',
    name: 'Offline Student',
    email: 'guest@offline.local',
    role: 'student',
    subjects: ['chemistry', 'biology', 'physics'],
    createdAt: new Date().toISOString(),
  }
}

export const useSession = create<SessionState>((set) => ({
  user: null,
  token: null,
  isGuest: false,
  hydrated: false,
  loading: false,
  error: null,

  async login(email, password) {
    set({ loading: true, error: null })
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload?.error?.message || `Login failed (${response.status})`)
      }

      const { user, token } = payload.data || payload
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify({ user, token }))
      await SecureStore.deleteItemAsync(GUEST_KEY)
      set({ user, token, isGuest: false, loading: false })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed'
      set({ loading: false, error: message })
      throw err
    }
  },

  async register(name, email, password, schoolCode) {
    set({ loading: true, error: null })
    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, schoolCode }),
      })

      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload?.error?.message || `Registration failed (${response.status})`)
      }

      const { user, token } = payload.data || payload
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify({ user, token }))
      await SecureStore.deleteItemAsync(GUEST_KEY)
      set({ user, token, isGuest: false, loading: false })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed'
      set({ loading: false, error: message })
      throw err
    }
  },

  async continueOffline() {
    set({ loading: true, error: null })
    try {
      await SecureStore.deleteItemAsync(SESSION_KEY)
      await SecureStore.setItemAsync(GUEST_KEY, '1')
    } catch {
      // fall back to in-memory guest mode if secure store is unavailable
    }
    set({ user: createGuestUser(), token: null, isGuest: true, loading: false })
  },

  async logout() {
    try {
      await SecureStore.deleteItemAsync(SESSION_KEY)
      await SecureStore.deleteItemAsync(GUEST_KEY)
    } catch {
      // ignore secure store deletion error
    }
    set({ user: null, token: null, isGuest: false, error: null })
  },

  clearError() {
    set({ error: null })
  },

  async hydrate() {
    try {
      const guest = await SecureStore.getItemAsync(GUEST_KEY)
      if (guest === '1') {
        set({ user: createGuestUser(), token: null, isGuest: true })
        return
      }

      const raw = await SecureStore.getItemAsync(SESSION_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { user?: User; token?: string }
        if (parsed.user && parsed.token) {
          set({ user: parsed.user, token: parsed.token, isGuest: false })
        }
      }
    } catch {
      // ignore parse error
    } finally {
      set({ hydrated: true })
    }
  },
}))
