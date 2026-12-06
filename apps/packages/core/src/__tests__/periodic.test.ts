import { describe, expect, it } from 'vitest'
import { FAMILIES, familyFor, PERIODIC_ELEMENTS } from '../periodic'

describe('Periodic table specifications', () => {
  it('contains exactly 118 elements', () => {
    expect(PERIODIC_ELEMENTS).toHaveLength(118)
  })

  it('first element is Hydrogen and last is Oganesson', () => {
    const first = PERIODIC_ELEMENTS[0]!
    expect(first.number).toBe(1)
    expect(first.symbol).toBe('H')
    expect(first.name).toBe('Hydrogen')

    const last = PERIODIC_ELEMENTS[117]!
    expect(last.number).toBe(118)
    expect(last.symbol).toBe('Og')
    expect(last.name).toBe('Oganesson')
  })

  it('classifies element families correctly', () => {
    expect(familyFor(1)).toBe('reactiveNonmetal') // H
    expect(familyFor(2)).toBe('nobleGas') // He
    expect(familyFor(3)).toBe('alkali') // Li
    expect(familyFor(4)).toBe('alkalineEarth') // Be
    expect(familyFor(26)).toBe('transition') // Fe
    expect(familyFor(17)).toBe('halogen') // Cl
    expect(familyFor(57)).toBe('lanthanide') // La
    expect(familyFor(92)).toBe('actinide') // U
  })

  it('all 10 families are represented in the dataset', () => {
    const presentFamilies = new Set(PERIODIC_ELEMENTS.map((e) => e.family))
    for (const fam of FAMILIES) {
      expect(presentFamilies.has(fam)).toBe(true)
    }
  })
})
