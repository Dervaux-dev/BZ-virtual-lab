/**
 * Zero-dependency, typed IndexedDB persistence layer for offline-first BZ Virtual Lab.
 * Stores match the Milestone 1 schema so Milestone 9 cloud sync maps 1:1 to Supabase.
 */

export const DB_NAME = 'bz-virtual-lab-db'
export const DB_VERSION = 1

export type StoreName =
  | 'meta'
  | 'experimentProgress'
  | 'notebookEntries'
  | 'assessmentAttempts'
  | 'achievements'
  | 'installedPacks'
  | 'syncQueue'
  | 'licenseToken'

export interface MetaRecord {
  key: string
  value: unknown
  updatedAt: string
}

export interface ExperimentProgressRecord {
  experimentId: string
  level: 1 | 2 | 3 | 4
  currentStage: string
  stars: 0 | 1 | 2 | 3
  safetyScore: number
  bestScore: number
  attempts: number
  completedAt: string | null
  clientUpdatedAt: string
  revision: number
}

export interface NotebookEntryRecord {
  id: string
  experimentId: string
  title: string
  hypothesis: string
  equipment: string[]
  procedureNotes: string
  observations: string[]
  measurements: Array<{ label: string; value: string; unit?: string }>
  calculations: string
  conclusion: string
  personalNotes: string
  isConflictCopy: boolean
  clientUpdatedAt: string
  deletedAt: string | null
}

export interface AssessmentAttemptRecord {
  id: string
  experimentId: string
  phase: 'pre' | 'post' | 'exam'
  score: number
  total: number
  conceptBreakdown: Record<string, { correct: number; total: number }>
  answers: Array<{ questionId: string; answer: string | number; correct: boolean }>
  createdAt: string
}

export interface AchievementEventRecord {
  eventId: string
  kind: 'xp' | 'badge' | 'streak'
  code: string
  points: number
  createdAt: string
}

export interface InstalledPackRecord {
  subject: 'chemistry' | 'biology' | 'physics'
  version: string
  sizeBytes: number
  assetUrls: string[]
  installedAt: string
}

export interface SyncMutationRecord {
  mutationId: string
  entity: 'progress' | 'notebook' | 'assessment' | 'achievement'
  operation: 'upsert' | 'delete'
  payload: unknown
  createdAt: string
  retries: number
}

export interface LicenseTokenRecord {
  id: 'active'
  token: string
  tier: 'individual' | 'school'
  graceExpiresAt: string
  savedAt: string
}

const STORE_CONFIG: Record<StoreName, { keyPath: string; indexes?: Array<{ name: string; keyPath: string }> }> = {
  meta: { keyPath: 'key' },
  experimentProgress: { keyPath: 'experimentId' },
  notebookEntries: { keyPath: 'id', indexes: [{ name: 'byExperiment', keyPath: 'experimentId' }] },
  assessmentAttempts: { keyPath: 'id', indexes: [{ name: 'byExperiment', keyPath: 'experimentId' }] },
  achievements: { keyPath: 'eventId' },
  installedPacks: { keyPath: 'subject' },
  syncQueue: { keyPath: 'mutationId', indexes: [{ name: 'byCreatedAt', keyPath: 'createdAt' }] },
  licenseToken: { keyPath: 'id' },
}

let dbPromise: Promise<IDBDatabase | null> | null = null

export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined'
}

export function openLocalDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null)
  if (dbPromise) return dbPromise

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION)

      request.onupgradeneeded = () => {
        const db = request.result
        for (const [storeName, config] of Object.entries(STORE_CONFIG) as Array<
          [StoreName, (typeof STORE_CONFIG)[StoreName]]
        >) {
          if (!db.objectStoreNames.contains(storeName)) {
            const store = db.createObjectStore(storeName, { keyPath: config.keyPath })
            for (const index of config.indexes ?? []) {
              store.createIndex(index.name, index.keyPath, { unique: false })
            }
          }
        }
      }

      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => {
          db.close()
          dbPromise = null
        }
        resolve(db)
      }

      request.onerror = () => {
        dbPromise = null
        resolve(null)
      }
    } catch {
      dbPromise = null
      resolve(null)
    }
  })

  return dbPromise
}

export async function dbGet<T>(storeName: StoreName, key: IDBValidKey): Promise<T | null> {
  const db = await openLocalDb()
  if (!db) return null
  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly')
      const req = tx.objectStore(storeName).get(key)
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function dbPut<T>(storeName: StoreName, value: T): Promise<boolean> {
  const db = await openLocalDb()
  if (!db) return false
  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite')
      const req = tx.objectStore(storeName).put(value)
      req.onsuccess = () => resolve(true)
      req.onerror = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
}

export async function dbDelete(storeName: StoreName, key: IDBValidKey): Promise<boolean> {
  const db = await openLocalDb()
  if (!db) return false
  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite')
      const req = tx.objectStore(storeName).delete(key)
      req.onsuccess = () => resolve(true)
      req.onerror = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
}

export async function dbGetAll<T>(storeName: StoreName): Promise<T[]> {
  const db = await openLocalDb()
  if (!db) return []
  return new Promise<T[]>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly')
      const req = tx.objectStore(storeName).getAll()
      req.onsuccess = () => resolve((req.result as T[] | undefined) ?? [])
      req.onerror = () => resolve([])
    } catch {
      resolve([])
    }
  })
}

export async function dbGetAllByIndex<T>(
  storeName: StoreName,
  indexName: string,
  value: IDBValidKey,
): Promise<T[]> {
  const db = await openLocalDb()
  if (!db) return []
  return new Promise<T[]>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly')
      const req = tx.objectStore(storeName).index(indexName).getAll(value)
      req.onsuccess = () => resolve((req.result as T[] | undefined) ?? [])
      req.onerror = () => resolve([])
    } catch {
      resolve([])
    }
  })
}

export async function setMeta(key: string, value: unknown): Promise<boolean> {
  return dbPut<MetaRecord>('meta', { key, value, updatedAt: new Date().toISOString() })
}

export async function getMeta<T>(key: string): Promise<T | null> {
  const record = await dbGet<MetaRecord>('meta', key)
  return record ? (record.value as T) : null
}

export async function enqueueSyncMutation(
  mutation: Omit<SyncMutationRecord, 'retries' | 'createdAt'>,
): Promise<boolean> {
  return dbPut<SyncMutationRecord>('syncQueue', {
    ...mutation,
    createdAt: new Date().toISOString(),
    retries: 0,
  })
}

export async function getStorageEstimate(): Promise<{ usageBytes: number; quotaBytes: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null
  try {
    const estimate = await navigator.storage.estimate()
    return {
      usageBytes: estimate.usage ?? 0,
      quotaBytes: estimate.quota ?? 0,
    }
  } catch {
    return null
  }
}
