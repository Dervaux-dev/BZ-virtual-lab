import { useEffect, useRef } from 'react'
import type { Subject } from '../../../lib/types'
import { useRenderMode } from '../../../store/renderMode'
import { createLabGameScene, type LabSceneHandle } from './labGameScene'

export interface LabGameCanvasProps {
  subject: Subject
  onHandle: (handle: LabSceneHandle | null) => void
  onSelect: (id: string | null) => void
  onOverTarget: (over: boolean) => void
  onReady: () => void
  onError: (message: string) => void
}

/**
 * Thin React wrapper that owns one Babylon scene for a single subject.
 * Mount it with `key={subject}` so switching courses builds a fresh bench.
 */
export function LabGameCanvas({ subject, onHandle, onSelect, onOverTarget, onReady, onError }: LabGameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const callbacksRef = useRef({ onSelect, onOverTarget, onReady, onError })
  callbacksRef.current = { onSelect, onOverTarget, onReady, onError }
  const handleRef = useRef(onHandle)
  handleRef.current = onHandle

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let handle: LabSceneHandle | null = null
    let cancelled = false
    // Defer creation by a tick so React StrictMode's throwaway mount never builds a scene
    // (and never double-loads the hand/glassware GLBs in development).
    const timer = window.setTimeout(() => {
      if (cancelled || !canvas.isConnected) return
      try {
        const activeMode = useRenderMode.getState().mode
        handle = createLabGameScene(
          canvas,
          subject,
          {
            onSelect: (id) => callbacksRef.current.onSelect(id),
            onOverTarget: (over) => callbacksRef.current.onOverTarget(over),
            onReady: () => callbacksRef.current.onReady(),
            onError: (message) => callbacksRef.current.onError(message),
          },
          activeMode === 'lite3d' ? 'lite3d' : 'full3d',
        )
      } catch (error) {
        console.error('[lab-game] could not start renderer', error)
        callbacksRef.current.onError(error instanceof Error ? error.message : 'Your browser could not start WebGL.')
        return
      }
      handleRef.current(handle)
      if (handle) (window as unknown as { __labGame?: LabSceneHandle | null }).__labGame = handle
    }, 0)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      handleRef.current(null)
      const w = window as unknown as { __labGame?: LabSceneHandle | null }
      if (handle && w.__labGame === handle) w.__labGame = null
      handle?.dispose()
    }
  }, [subject])

  return (
    <canvas
      ref={canvasRef}
      className="lg-canvas"
      aria-label={`Interactive 3D ${subject} laboratory bench`}
      onContextMenu={(event) => event.preventDefault()}
    />
  )
}
