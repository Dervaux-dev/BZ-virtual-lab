import { describe, expect, it } from 'vitest'
import type { Experiment } from '../types'
import { isEffervescent, runSimulation } from '../simulation'

describe('Simulation engines integration', () => {
  it('handles empty experiment gracefully with error log', () => {
    const emptyChem: Experiment = {
      id: 'test-1',
      ownerId: 'user-1',
      name: 'Empty Chem',
      subject: 'chemistry',
      items: [],
      connections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const result = runSimulation(emptyChem)
    expect(result.status).toBe('failed')
    expect(result.log.some((l) => l.level === 'error')).toBe(true)
  })

  it('runs chemistry simulation with beaker and reagent', () => {
    const chemExp: Experiment = {
      id: 'test-2',
      ownerId: 'user-1',
      name: 'HCl in Beaker',
      subject: 'chemistry',
      items: [
        {
          id: 'b1',
          typeId: 'beaker',
          label: 'Beaker 1',
          position: { x: 100, y: 100 },
          rotation: 0,
          props: { contents: 'hydrochloric-acid', volume: 100 },
        },
      ],
      connections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const result = runSimulation(chemExp)
    expect(result.status).toBe('completed')
    expect(result.readings.some((r) => r.label === 'Beaker 1 pH' && r.value === '1.0')).toBe(true)
    expect(result.readings.some((r) => r.label === 'Beaker 1 volume' && r.value === '100')).toBe(true)
  })

  it('does not report chemistry readings for reagents with zero volume', () => {
    const chemExp: Experiment = {
      id: 'test-zero-volume',
      ownerId: 'user-1',
      name: 'Zero volume reagents',
      subject: 'chemistry',
      items: [
        {
          id: 'b1',
          typeId: 'beaker',
          label: 'Empty Beaker',
          position: { x: 100, y: 100 },
          rotation: 0,
          props: { contents: 'hydrochloric-acid', volume: 0 },
        },
        {
          id: 't1',
          typeId: 'test-tube',
          label: 'Empty Tube',
          position: { x: 200, y: 100 },
          rotation: 0,
          props: { contents: 'sulfuric-acid', volume: 0 },
        },
      ],
      connections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const result = runSimulation(chemExp)
    expect(result.status).toBe('completed')
    expect(result.readings).toEqual([])
    expect(result.log.some((l) => l.level === 'warn' && l.message.includes('no reagent volume'))).toBe(true)
    expect(result.log.some((l) => l.level === 'warn' && l.message.includes('No vessel contained a reagent'))).toBe(true)
  })

  it('uses recorded reagent additions for mixture readings and observations', () => {
    const chemExp: Experiment = {
      id: 'test-additions',
      ownerId: 'user-1',
      name: 'Neutralisation by pouring',
      subject: 'chemistry',
      items: [
        {
          id: 'b1',
          typeId: 'beaker',
          label: 'Mixing beaker',
          position: { x: 100, y: 100 },
          rotation: 0,
          props: {
            capacity: 250,
            contents: 'sodium-hydroxide',
            volume: 50,
            reagentAdditions: [
              { reagent: 'hydrochloric-acid', amount: 50, phase: 'liquid' },
              { reagent: 'sodium-hydroxide', amount: 50, phase: 'liquid' },
            ],
          },
        },
      ],
      connections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const result = runSimulation(chemExp)
    expect(result.status).toBe('completed')
    expect(result.readings.some((r) => r.label === 'Mixing beaker pH' && r.value === '7.00')).toBe(true)
    expect(result.readings.some((r) => r.label === 'Mixing beaker volume' && r.value === '100')).toBe(true)
    expect(result.log.some((l) => l.message.includes('Hydrochloric acid (50.0 ml) was added'))).toBe(true)
  })

  it('reports effervescence when a solid is added to an acid', () => {
    const chemExp: Experiment = {
      id: 'test-solid',
      ownerId: 'user-1',
      name: 'Solid in acid',
      subject: 'chemistry',
      items: [
        {
          id: 'b1',
          typeId: 'beaker',
          label: 'Reaction beaker',
          position: { x: 100, y: 100 },
          rotation: 0,
          props: {
            capacity: 250,
            contents: 'hydrochloric-acid',
            volume: 50,
            reagentAdditions: [
              { reagent: 'hydrochloric-acid', amount: 50, phase: 'liquid' },
              { reagent: 'sodium-bicarbonate', amount: 8, phase: 'solid' },
            ],
          },
        },
      ],
      connections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const result = runSimulation(chemExp)
    expect(result.log.some((l) => l.message.includes('Effervescence observed'))).toBe(true)
    expect(result.log.some((l) => l.message.includes('Sodium bicarbonate (8.0 g) was added'))).toBe(true)
  })

  it('does not report effervescence when sodium chloride is added to acid', () => {
    const chemExp: Experiment = {
      id: 'test-no-gas',
      ownerId: 'user-1',
      name: 'Salt in acid',
      subject: 'chemistry',
      items: [
        {
          id: 'b1',
          typeId: 'beaker',
          label: 'Reaction beaker',
          position: { x: 100, y: 100 },
          rotation: 0,
          props: {
            reagentAdditions: [
              { reagent: 'hydrochloric-acid', amount: 50, phase: 'liquid' },
              { reagent: 'sodium-chloride', amount: 8, phase: 'solid' },
            ],
          },
        },
      ],
      connections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    const result = runSimulation(chemExp)
    expect(result.log.some((entry) => entry.message.includes('Effervescence observed'))).toBe(false)
  })

  it('flags only the fizzing bicarbonate-acid mixture as effervescent', () => {
    const vessel = (props: Record<string, unknown>) => ({
      id: 'b1',
      typeId: 'beaker',
      label: 'Beaker',
      position: { x: 0, y: 0 },
      rotation: 0,
      props,
    })

    expect(
      isEffervescent(
        vessel({
          reagentAdditions: [
            { reagent: 'hydrochloric-acid', amount: 50, phase: 'liquid' },
            { reagent: 'sodium-bicarbonate', amount: 8, phase: 'solid' },
          ],
        }),
      ),
    ).toBe(true)
    expect(
      isEffervescent(
        vessel({ reagentAdditions: [{ reagent: 'sodium-bicarbonate', amount: 8, phase: 'solid' }] }),
      ),
    ).toBe(false)
    expect(
      isEffervescent(
        vessel({
          reagentAdditions: [
            { reagent: 'hydrochloric-acid', amount: 50, phase: 'liquid' },
            { reagent: 'sodium-chloride', amount: 8, phase: 'solid' },
          ],
        }),
      ),
    ).toBe(false)
  })

  it('runs physics simulation with pendulum and Ohm law circuit', () => {
    const physExp: Experiment = {
      id: 'test-3',
      ownerId: 'user-1',
      name: 'Physics Circuit & Pendulum',
      subject: 'physics',
      items: [
        {
          id: 'p1',
          typeId: 'pendulum',
          label: 'My Pendulum',
          position: { x: 50, y: 50 },
          rotation: 0,
          props: { length: 1, gravity: 9.81 },
        },
        {
          id: 'bat1',
          typeId: 'battery',
          label: '9V Battery',
          position: { x: 200, y: 50 },
          rotation: 0,
          props: { voltage: 9 },
        },
        {
          id: 'res1',
          typeId: 'resistor',
          label: '100 Ohm Resistor',
          position: { x: 300, y: 50 },
          rotation: 0,
          props: { resistance: 100 },
        },
      ],
      connections: [
        { id: 'c1', from: { itemId: 'bat1', portId: '+' }, to: { itemId: 'res1', portId: 'left' }, kind: 'wire' },
        { id: 'c2', from: { itemId: 'res1', portId: 'right' }, to: { itemId: 'bat1', portId: '-' }, kind: 'wire' },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const result = runSimulation(physExp)
    expect(result.status).toBe('completed')
    expect(result.readings.some((r) => r.label === 'My Pendulum period')).toBe(true)
    expect(result.readings.some((r) => r.label === '100 Ohm Resistor current' && r.value === '90.00')).toBe(true)
    expect(result.readings.some((r) => r.label === '100 Ohm Resistor power' && r.value === '0.810')).toBe(true)
  })

  it('runs biology simulation with microscope and slide', () => {
    const bioExp: Experiment = {
      id: 'test-4',
      ownerId: 'user-1',
      name: 'Onion Cell Slide',
      subject: 'biology',
      items: [
        {
          id: 'm1',
          typeId: 'microscope',
          label: 'Scope',
          position: { x: 100, y: 100 },
          rotation: 0,
          props: { magnification: '400x', light: true },
        },
        {
          id: 's1',
          typeId: 'glass-slide',
          label: 'Slide',
          position: { x: 250, y: 100 },
          rotation: 0,
          props: { specimen: 'onion epidermis', stain: 'iodine' },
        },
      ],
      connections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const result = runSimulation(bioExp)
    expect(result.status).toBe('completed')
    expect(result.readings.some((r) => r.label === 'Scope magnification' && r.value === '400x')).toBe(true)
    expect(result.readings.some((r) => r.label === 'Slide specimen' && r.value === 'onion epidermis')).toBe(true)
  })
})
