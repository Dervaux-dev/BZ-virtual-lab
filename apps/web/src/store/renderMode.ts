import { create } from 'zustand'

export type RenderMode = '3d' | '2d'

interface NavigatorHints {
  deviceMemory?: number
  connection?: { saveData?: boolean }
}

const STORAGE_KEY = 'bz-render-mode'

function detectLowEnd(): boolean {
  if (typeof window === 'undefined') return false
  const hints = navigator as Navigator & NavigatorHints
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const smallScreen = Math.min(window.screen.width, window.screen.height) <= 480
  const lowMemory = hints.deviceMemory !== undefined && hints.deviceMemory <= 4
  const fewCores = hints.hardwareConcurrency !== undefined && hints.hardwareConcurrency <= 4
  return Boolean(hints.connection?.saveData || lowMemory || (coarse && smallScreen) || (coarse && fewCores))
}

function initialMode(): RenderMode {
  if (typeof window === 'undefined') return '3d'
  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (stored === '3d' || stored === '2d') return stored
  return detectLowEnd() ? '2d' : '3d'
}

interface RenderModeState {
  mode: RenderMode
  lowEnd: boolean
  setMode(mode: RenderMode): void
  toggleMode(): void
}

export const useRenderMode = create<RenderModeState>((set) => ({
  mode: initialMode(),
  lowEnd: detectLowEnd(),
  setMode(mode) {
    if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, mode)
    set({ mode })
  },
  toggleMode() {
    set((state) => {
      const mode = state.mode === '3d' ? '2d' : '3d'
      if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, mode)
      return { mode }
    })
  },
}))
