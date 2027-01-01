/**
 * Rolling frame-time guard that recommends downgrading rendering quality when
 * sustained FPS stays below threshold (default < 20 FPS for > 5 seconds).
 */

export interface FpsGuardOptions {
  windowSize?: number
  minFps?: number
  sustainMs?: number
}

export interface FpsGuardResult {
  fps: number
  shouldDowngrade: boolean
}

export interface FpsGuard {
  pushFrame(deltaMs: number): FpsGuardResult
  reset(): void
}

export function createFpsGuard(options: FpsGuardOptions = {}): FpsGuard {
  const windowSize = options.windowSize ?? 60
  const minFps = options.minFps ?? 20
  const sustainMs = options.sustainMs ?? 5000

  let samples: number[] = []
  let belowThresholdMs = 0
  let triggered = false

  return {
    pushFrame(deltaMs: number): FpsGuardResult {
      if (!Number.isFinite(deltaMs) || deltaMs <= 0) {
        return { fps: 0, shouldDowngrade: false }
      }
      // Clamp extreme spikes (e.g. tab backgrounded) so resuming never falsely triggers downgrade.
      const clamped = Math.min(deltaMs, 250)
      samples.push(clamped)
      if (samples.length > windowSize) samples.shift()

      const averageMs = samples.reduce((sum, v) => sum + v, 0) / samples.length
      const fps = averageMs > 0 ? Math.min(120, Math.round(1000 / averageMs)) : 0

      if (!triggered && samples.length >= Math.min(20, windowSize)) {
        if (fps < minFps) {
          belowThresholdMs += clamped
          if (belowThresholdMs >= sustainMs) {
            triggered = true
            return { fps, shouldDowngrade: true }
          }
        } else {
          belowThresholdMs = Math.max(0, belowThresholdMs - clamped * 2)
        }
      }

      return { fps, shouldDowngrade: false }
    },

    reset() {
      samples = []
      belowThresholdMs = 0
      triggered = false
    },
  }
}
