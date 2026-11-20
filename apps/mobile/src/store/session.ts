import { create } from 'zustand'
import * as SecureStore from 'expo-secure-store'
import type { User } from '@bz/core'

const SESSION_KEY = 'bz.mobile.session'
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api'

interface SessionState {
  user: User | null
  token: string | null
  isGuest: boolean
  loading: boolean
  error: string | null
  login(email: string, password: string): Promise<void>
  register(name: string, email: string, password: string): Promise<void>
  continueOffline(): void
  logout(): Promise<void>
  clearError(): void
  hydrate(): Promise<void>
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
      set({ user, token, isGuest: false, loading: false })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed'
      set({ loading: false, error: message })
      throw err
    }
  },

  async register(name, email, password) {
    set({ loading: true, error: null })
    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      })

      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload?.error?.message || `Registration failed (${response.status})`)
      }

      const { user, token } = payload.data || payload
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify({ user, token }))
      set({ user, token, isGuest: false, loading: false })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed'
      set({ loading: false, error: message })
      throw err
    }
  },

  continueOffline() {
    const guestUser: User = {
      id: 'guest-local-user',
      name: 'Offline Student',
      email: 'guest@offline.local',
      role: 'student',
      subjects: ['chemistry', 'biology', 'physics'],
      createdAt: new Date().toISOString(),
    }
    set({ user: guestUser, token: null, isGuest: true, error: null })
  },

  async logout() {
    try {
      await SecureStore.deleteItemAsync(SESSION_KEY)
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
      const raw = await SecureStore.getItemAsync(SESSION_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { user?: User; token?: string }
        if (parsed.user && parsed.token) {
          set({ user: parsed.user, token: parsed.token, isGuest: false })
        }
      }
    } catch {
      // ignore parse error
    }
  },
}))
