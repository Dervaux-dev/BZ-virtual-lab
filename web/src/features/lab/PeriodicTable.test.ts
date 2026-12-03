import { describe, expect, it } from 'vitest'
import { PERIODIC_ELEMENTS } from './PeriodicTable'

describe('periodic table data', () => {
  it('contains all 118 elements with unique atomic numbers and symbols', () => {
    expect(PERIODIC_ELEMENTS).toHaveLength(118)
    expect(new Set(PERIODIC_ELEMENTS.map((element) => element.number)).size).toBe(118)
    expect(new Set(PERIODIC_ELEMENTS.map((element) => element.symbol)).size).toBe(118)
    expect(PERIODIC_ELEMENTS[0]).toMatchObject({
      number: 1,
      symbol: 'H',
      name: 'Hydrogen',
      group: 1,
      period: 1,
    })
    expect(PERIODIC_ELEMENTS[117]).toMatchObject({
      number: 118,
      symbol: 'Og',
      name: 'Oganesson',
      group: 18,
      period: 7,
    })
  })
})
