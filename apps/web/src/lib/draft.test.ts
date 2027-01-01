import { afterEach, describe, expect, it } from 'vitest'
import type { Item } from './types'
import { readDraft, saveDraft } from './draft'

// Minimal localStorage stub: the test environment runs in node, and the
// draft helpers must also survive a missing/blocked storage (see their
// try/catch handling).
class MemoryStorage {
  private store = new Map<string, string>()
  getItem(key: string): string | null {
    return this.store.get(key) ?? null
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value)
  }
  removeItem(key: string): void {
    this.store.delete(key)
  }
}

const target = globalThis as { localStorage?: unknown }

function installStorage(): void {
  target.localStorage = new MemoryStorage()
}

function storage(): MemoryStorage {
  return target.localStorage as MemoryStorage
}

const bulb: Item = {
  id: 'item-1',
  typeId: 'bulb',
  label: 'Lamp',
  position: { x: 120, y: 90 },
  rotation: 15,
  props: { resistance: 240 },
}

describe('bench drafts', () => {
  afterEach(() => {
    target.localStorage = undefined
  })

  it('round-trips a draft and keeps subjects independent', () => {
    installStorage()
    saveDraft({ subject: 'physics', id: null, name: 'Circuit lab', items: [bulb], connections: [], at: Date.now() })
    saveDraft({ subject: 'chemistry', id: 'exp-7', name: 'Acids', items: [], connections: [], at: Date.now() })

    const physics = readDraft('physics')
    expect(physics?.name).toBe('Circuit lab')
    expect(physics?.items).toHaveLength(1)
    expect(physics?.items[0]?.props.resistance).toBe(240)

    // A later save for another subject must not clobber the first draft.
    expect(readDraft('chemistry')?.id).toBe('exp-7')
    expect(readDraft('biology')).toBeNull()
  })

  it('rejects malformed, foreign or expired drafts', () => {
    installStorage()
    storage().setItem('bz.bench-draft', '{not json')
    expect(readDraft('physics')).toBeNull()

    storage().setItem(
      'bz.bench-draft',
      JSON.stringify({ physics: { subject: 'physics', id: null, name: 'x', items: [], connections: [], at: Date.now() } }),
    )
    expect(readDraft('chemistry')).toBeNull()

    storage().setItem(
      'bz.bench-draft',
      JSON.stringify({
        physics: {
          subject: 'physics',
          id: null,
          name: 'stale',
          items: [bulb],
          connections: [],
          at: Date.now() - 31 * 24 * 60 * 60 * 1000,
        },
      }),
    )
    expect(readDraft('physics')).toBeNull()
  })

  it('works without any storage available', () => {
    // No localStorage installed: helpers must fail soft, not throw.
    target.localStorage = undefined
    expect(() =>
      saveDraft({ subject: 'biology', id: null, name: 'Cells', items: [], connections: [], at: Date.now() }),
    ).not.toThrow()
    expect(readDraft('biology')).toBeNull()
  })
})
