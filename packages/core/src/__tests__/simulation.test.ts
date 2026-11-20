import { describe, expect, it } from 'vitest'
import type { Experiment } from '../types'
import { runSimulation } from '../simulation'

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
      connections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const result = runSimulation(physExp)
    expect(result.status).toBe('completed')
    expect(result.readings.some((r) => r.label === 'My Pendulum period')).toBe(true)
    expect(result.readings.some((r) => r.label === 'Current' && r.value === '90.00')).toBe(true)
    expect(result.readings.some((r) => r.label === 'Power' && r.value === '0.810')).toBe(true)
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
