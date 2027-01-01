import { describe, expect, it } from 'vitest'
import { createFpsGuard } from './fpsGuard'

describe('createFpsGuard', () => {
  it('does not trigger downgrade at steady 30 FPS', () => {
    const guard = createFpsGuard({ windowSize: 20, minFps: 20, sustainMs: 1000 })
    let downgraded = false
    for (let i = 0; i < 120; i += 1) {
      const res = guard.pushFrame(33.3)
      if (res.shouldDowngrade) downgraded = true
      expect(res.fps).toBeGreaterThanOrEqual(29)
    }
    expect(downgraded).toBe(false)
  })

  it('triggers downgrade once sustained FPS stays below 20 FPS', () => {
    const guard = createFpsGuard({ windowSize: 20, minFps: 20, sustainMs: 1000 })
    let triggers = 0
    for (let i = 0; i < 60; i += 1) {
      const res = guard.pushFrame(80) // 12.5 FPS
      if (res.shouldDowngrade) triggers += 1
    }
    expect(triggers).toBe(1)
  })

  it('resets state cleanly', () => {
    const guard = createFpsGuard({ windowSize: 10, minFps: 20, sustainMs: 500 })
    for (let i = 0; i < 30; i += 1) guard.pushFrame(100)
    guard.reset()
    const res = guard.pushFrame(16.6)
    expect(res.fps).toBeGreaterThanOrEqual(59)
    expect(res.shouldDowngrade).toBe(false)
  })
})
