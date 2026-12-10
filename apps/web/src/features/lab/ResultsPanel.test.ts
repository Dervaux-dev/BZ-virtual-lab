import { BarController, Chart as ChartJS, LineController } from 'chart.js'
import { describe, expect, it } from 'vitest'
import './ResultsPanel'

describe('results chart controllers', () => {
  it('registers the chart types used by the simulation results', () => {
    expect(ChartJS.registry.getController('bar')).toBe(BarController)
    expect(ChartJS.registry.getController('line')).toBe(LineController)
  })
})
