import { create } from 'zustand'
import {
  detectDeviceCapabilities,
  type DeviceCapabilities,
  type QualityMode,
  type RenderPreference,
} from '../features/device-detection/detectDevice'
import { setMeta } from '../services/localDb'

export type { QualityMode, RenderPreference, DeviceCapabilities }
/** @deprecated Use QualityMode ('full3d' | 'lite3d' | '2d'). */
export type RenderMode = QualityMode

const PREFERENCE_KEY = 'bz-render-preference'
const LEGACY_STORAGE_KEY = 'bz-render-mode'

function readStoredPreference(): RenderPreference {
  if (typeof window === 'undefined') return 'auto'
  try {
    const stored = window.localStorage.getItem(PREFERENCE_KEY)
    if (stored === 'auto' || stored === 'full3d' || stored === 'lite3d' || stored === '2d') {
      return stored
    }
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY)
    if (legacy === '2d') return '2d'
    if (legacy === '3d') return 'auto'
  } catch {
    // Storage may be blocked in private mode.
  }
  return 'auto'
}

function persistPreference(preference: RenderPreference): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PREFERENCE_KEY, preference)
    window.localStorage.setItem(LEGACY_STORAGE_KEY, preference === '2d' ? '2d' : '3d')
  } catch {
    // Ignore storage errors.
  }
  void setMeta('renderPreference', preference)
}

function resolveMode(preference: RenderPreference, capabilities: DeviceCapabilities): QualityMode {
  if (preference === 'auto') return capabilities.recommendedMode
  if (capabilities.supportedModes.includes(preference)) return preference
  return capabilities.recommendedMode
}

const initialCapabilities = detectDeviceCapabilities({ runBenchmark: true })
const initialPreference = readStoredPreference()
const initialResolvedMode = resolveMode(initialPreference, initialCapabilities)

if (typeof window !== 'undefined') {
  void setMeta('deviceCapabilities', initialCapabilities)
}

interface RenderModeState {
  preference: RenderPreference
  mode: QualityMode
  capabilities: DeviceCapabilities
  lowEnd: boolean
  is3D: boolean
  setPreference(preference: RenderPreference): void
  setMode(mode: QualityMode): void
  toggleMode(): void
  downgrade(): QualityMode
  refreshDetection(): void
}

export const useRenderMode = create<RenderModeState>((set, get) => ({
  preference: initialPreference,
  mode: initialResolvedMode,
  capabilities: initialCapabilities,
  lowEnd: initialResolvedMode !== 'full3d',
  is3D: initialResolvedMode !== '2d',

  setPreference(preference) {
    const capabilities = get().capabilities
    const mode = resolveMode(preference, capabilities)
    persistPreference(preference)
    set({ preference, mode, lowEnd: mode !== 'full3d', is3D: mode !== '2d' })
  },

  setMode(requested) {
    const capabilities = get().capabilities
    const mode = capabilities.supportedModes.includes(requested)
      ? requested
      : capabilities.recommendedMode
    persistPreference(mode)
    set({ preference: mode, mode, lowEnd: mode !== 'full3d', is3D: mode !== '2d' })
  },

  toggleMode() {
    const current = get().mode
    const capabilities = get().capabilities
    const next: QualityMode =
      current === '2d'
        ? capabilities.supportedModes.includes('lite3d')
          ? capabilities.recommendedMode === 'full3d'
            ? 'full3d'
            : 'lite3d'
          : '2d'
        : '2d'
    persistPreference(next)
    set({ preference: next, mode: next, lowEnd: next !== 'full3d', is3D: next !== '2d' })
  },

  downgrade() {
    const current = get().mode
    const next: QualityMode = current === 'full3d' ? 'lite3d' : '2d'
    persistPreference(next)
    set({ preference: next, mode: next, lowEnd: true, is3D: next !== '2d' })
    return next
  },

  refreshDetection() {
    const capabilities = detectDeviceCapabilities({ runBenchmark: true })
    const mode = resolveMode(get().preference, capabilities)
    void setMeta('deviceCapabilities', capabilities)
    set({ capabilities, mode, lowEnd: mode !== 'full3d', is3D: mode !== '2d' })
  },
}))
