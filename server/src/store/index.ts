import { isSupabaseConfigured } from '../config/env'
import { createMemoryStore } from './memory'
import { createSupabaseStore } from './supabaseStore'
import type { DataStore } from './types'

let cached: DataStore | null = null

export function getStore(): DataStore {
  if (!cached) {
    cached = isSupabaseConfigured() ? createSupabaseStore() : createMemoryStore()
  }
  return cached
}

export function isPersistentStore(): boolean {
  return isSupabaseConfigured()
}

export type {
  CreateExperimentInput,
  CreateUserInput,
  DataStore,
  UpdateExperimentInput,
} from './types'
