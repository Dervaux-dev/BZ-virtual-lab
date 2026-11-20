import { describe, expect, it } from 'vitest'
import type { Experiment, Item } from '../lib/types'
import { chemistryEngine } from './chemistry'

function vessel(id: string, contents: string, volume: number): Item {
  return {
    id,
    typeId: 'beaker',
    label: id,
    position: { x: 0, y: 0 },
    rotation: 0,
    props: { contents, volume },
  }
}

function experiment(items: Item[]): Experiment {
  return {
    id: 'exp-1',
    ownerId: 'user-1',
    name: 'Test',
    subject: 'chemistry',
    items,
    connections: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

describe('chemistry engine', () => {
  it('fails when the bench is empty', () => {
    const result = chemistryEngine.run(experiment([]), {})
    expect(result.status).toBe('failed')
  })

  it('neutralises equal volumes of acid and base to pH 7', () => {
    const result = chemistryEngine.run(
      experiment([vessel('acid', 'hydrochloric-acid', 50), vessel('base', 'sodium-hydroxide', 50)]),
      {},
    )
    const mixture = result.readings.find((reading) => reading.label === 'Mixture pH')
    expect(mixture?.value).toBe('7.00')
    expect(result.charts).toHaveLength(1)
  })

  it('reports a chart when only one reagent is present', () => {
    const result = chemistryEngine.run(experiment([vessel('acid', 'hydrochloric-acid', 25)]), {})
    expect(result.readings.some((reading) => reading.label.endsWith('pH'))).toBe(true)
    expect(result.charts[0]?.type).toBe('bar')
  })

  it('reports pH readings for the added acids and bases', () => {
    const result = chemistryEngine.run(
      experiment([
        vessel('vinegar acid', 'acetic-acid', 25),
        vessel('citrus acid', 'citric-acid', 25),
        vessel('weak base', 'ammonia', 25),
        vessel('baking soda', 'sodium-bicarbonate', 25),
      ]),
      {},
    )

    expect(result.readings.map((reading) => reading.value)).toEqual(['3.0', '25', '3.0', '25', '11.0', '25', '8.0', '25', '7.00'])
    expect(result.log.some((entry) => entry.message.includes('Acetic acid'))).toBe(true)
    expect(result.log.some((entry) => entry.message.includes('Ammonia solution'))).toBe(true)
  })
})
