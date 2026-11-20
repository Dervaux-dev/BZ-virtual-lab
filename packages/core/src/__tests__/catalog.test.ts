import { describe, expect, it } from 'vitest'
import { CHEMICAL_OPTIONS, itemsForSubject, itemTypes, subjects } from '../catalog'

describe('Catalog specifications', () => {
  it('contains exactly 3 subjects', () => {
    expect(subjects).toHaveLength(3)
    const ids = subjects.map((s) => s.id)
    expect(ids).toContain('chemistry')
    expect(ids).toContain('biology')
    expect(ids).toContain('physics')
  })

  it('contains exactly 16 item types across all subjects', () => {
    expect(itemTypes).toHaveLength(16)

    const chemItems = itemsForSubject('chemistry')
    expect(chemItems).toHaveLength(6)

    const bioItems = itemsForSubject('biology')
    expect(bioItems).toHaveLength(4)

    const physItems = itemsForSubject('physics')
    expect(physItems).toHaveLength(6)
  })

  it('every item type has valid sizes and property schemas', () => {
    for (const item of itemTypes) {
      expect(item.id).toBeTruthy()
      expect(item.size.width).toBeGreaterThan(0)
      expect(item.size.height).toBeGreaterThan(0)
      expect(Array.isArray(item.propertySchema)).toBe(true)
      expect(typeof item.defaultProps).toBe('object')
    }
  })

  it('contains essential chemical reagents in CHEMICAL_OPTIONS', () => {
    expect(CHEMICAL_OPTIONS).toContain('hydrochloric-acid')
    expect(CHEMICAL_OPTIONS).toContain('sodium-hydroxide')
    expect(CHEMICAL_OPTIONS).toContain('water')
  })
})
