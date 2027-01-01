import type { Connection, Item, Subject } from './types'

const DRAFT_KEY = 'bz.bench-draft'
const DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

/**
 * Local snapshot of the open bench, kept per subject so switching between
 * chemistry, biology and physics never clobbers another subject's work.
 * Written on every change (debounced by the caller) so a reload, a crash or
 * a fully offline session never loses work that has not been saved to the
 * server.
 */
export interface BenchDraft {
  subject: Subject
  id: string | null
  name: string
  items: Item[]
  connections: Connection[]
  at: number
}

type DraftFile = Partial<Record<Subject, BenchDraft>>

function readFile(): DraftFile {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as DraftFile | null
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function isSubject(value: unknown): value is Subject {
  return value === 'chemistry' || value === 'biology' || value === 'physics'
}

function validDraft(value: unknown): value is BenchDraft {
  if (!value || typeof value !== 'object') return false
  const draft = value as Partial<BenchDraft>
  return (
    isSubject(draft.subject) &&
    Array.isArray(draft.items) &&
    Array.isArray(draft.connections) &&
    typeof draft.at === 'number' &&
    Date.now() - draft.at <= DRAFT_MAX_AGE_MS
  )
}

export function saveDraft(draft: BenchDraft): void {
  try {
    const file = readFile()
    file[draft.subject] = draft
    localStorage.setItem(DRAFT_KEY, JSON.stringify(file))
  } catch {
    // Quota exceeded / private mode: drafts are best-effort only.
  }
}

export function readDraft(subject: Subject): BenchDraft | null {
  try {
    const draft = readFile()[subject]
    if (!validDraft(draft) || draft.subject !== subject) return null
    return {
      subject: draft.subject,
      id: typeof draft.id === 'string' ? draft.id : null,
      name: typeof draft.name === 'string' ? draft.name : 'Untitled experiment',
      items: draft.items,
      connections: draft.connections,
      at: draft.at,
    }
  } catch {
    return null
  }
}
