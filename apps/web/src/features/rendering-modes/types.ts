import type { CircuitModelState, CircuitSolution } from '@bz/core'
import type { QualityMode } from '../device-detection/detectDevice'

export interface RendererQualityProfile {
  mode: QualityMode
  label: string
  maxDpr: number
  antialias: boolean
  preserveDrawingBuffer: boolean
  shadows: boolean
  particles: boolean
  pointLights: boolean
  cylinderSegments: number
  sphereSegments: number
  usesWebgl: boolean
}

export const QUALITY_PROFILES: Record<QualityMode, RendererQualityProfile> = {
  full3d: {
    mode: 'full3d',
    label: 'Full 3D',
    maxDpr: 2,
    antialias: true,
    preserveDrawingBuffer: false,
    shadows: true,
    particles: true,
    pointLights: true,
    cylinderSegments: 24,
    sphereSegments: 16,
    usesWebgl: true,
  },
  lite3d: {
    mode: 'lite3d',
    label: 'Lite 3D',
    maxDpr: 1,
    antialias: false,
    preserveDrawingBuffer: false,
    shadows: false,
    particles: false,
    pointLights: false,
    cylinderSegments: 10,
    sphereSegments: 8,
    usesWebgl: true,
  },
  '2d': {
    mode: '2d',
    label: '2D Interactive',
    maxDpr: 1,
    antialias: false,
    preserveDrawingBuffer: false,
    shadows: false,
    particles: false,
    pointLights: false,
    cylinderSegments: 0,
    sphereSegments: 0,
    usesWebgl: false,
  },
}

export type CircuitAction =
  | { type: 'TOGGLE_SWITCH' }
  | { type: 'TOGGLE_SUPPLY' }

export interface AdaptiveCircuitRendererProps {
  profile: RendererQualityProfile
  model: CircuitModelState
  solution: CircuitSolution
  onAction: (action: CircuitAction) => void
  onFpsSample?: (fps: number) => void
  onContextLost?: (reason: string) => void
}
