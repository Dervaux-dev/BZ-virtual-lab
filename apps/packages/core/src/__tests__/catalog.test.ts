import { describe, expect, it } from 'vitest'
import {
  CHEMICAL_OPTIONS,
  LIQUID_COLOR_OPTIONS,
  itemsForSubject,
  itemTypes,
  liquidLevelFromProps,
  subjects,
} from '../catalog'

describe('Catalog specifications', () => {
  it('contains exactly 3 subjects', () => {
    expect(subjects).toHaveLength(3)
    const ids = subjects.map((s) => s.id)
    expect(ids).toContain('chemistry')
    expect(ids).toContain('biology')
    expect(ids).toContain('physics')
  })

  it('contains the bundled item types across all subjects', () => {
    expect(itemTypes).toHaveLength(21)

    const chemItems = itemsForSubject('chemistry')
    expect(chemItems).toHaveLength(6)

    const bioItems = itemsForSubject('biology')
    expect(bioItems).toHaveLength(4)

    const physItems = itemsForSubject('physics')
    expect(physItems).toHaveLength(11)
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

  it('gives glassware visible liquid level and colour controls', () => {
    for (const id of ['beaker', 'test-tube', 'flask']) {
      const item = itemTypes.find((candidate) => candidate.id === id)
      expect(item?.propertySchema.map((field) => field.key)).toContain('liquidLevel')
      expect(item?.propertySchema.map((field) => field.key)).toContain('liquidColor')
    }
    expect(LIQUID_COLOR_OPTIONS).toContain('blue')
    expect(liquidLevelFromProps({ liquidLevel: 40 })).toBe(40)
    expect(liquidLevelFromProps({ volume: 50, capacity: 200 })).toBe(25)
  })
})
