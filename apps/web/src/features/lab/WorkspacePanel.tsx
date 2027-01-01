import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { ItemType, Subject } from '../../lib/types'
import { useCatalog } from '../../store/catalog'
import { useExperiment } from '../../store/experiment'
import { useRenderMode } from '../../store/renderMode'
import { ExperimentControls } from './ExperimentControls'
import { LAB_ACCENTS } from './labTheme'
import { hasCircuitItems } from './labUtils'

// Konva (~90KB gz) is only needed once the 2D bench is shown; keep it out
// of the first paint so login/subjects load fast on slow connections.
const CanvasBench = lazy(() => import('./CanvasBench').then((module) => ({ default: module.CanvasBench })))
const Bench3D = lazy(() => import('./Bench3D').then((module) => ({ default: module.Bench3D })))

const EMPTY_TYPES: ItemType[] = []

interface BenchBoundaryProps {
  children: ReactNode
  onError(error: Error): void
}

class BenchErrorBoundary extends Component<BenchBoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError(error)
    if (info.componentStack) console.warn('3D bench failed, using 2D bench', info.componentStack)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

const SUBJECT_ICONS: Record<Subject, string> = {
  physics: '⚡',
  chemistry: '⚗️',
  biology: '🔬',
}

export function WorkspacePanel({ subject, immersive = false }: { subject: Subject; immersive?: boolean }) {
  const { t } = useTranslation()
  const items = useExperiment((state) => state.items)
  const connections = useExperiment((state) => state.connections)
  const mode = useRenderMode((state) => state.mode)
  const catalogTypes = useCatalog((state) => state.itemsBySubject[subject]) ?? EMPTY_TYPES
  const [failed, setFailed] = useState(false)
  const handleError = useCallback(() => setFailed(true), [])

  useEffect(() => {
    setFailed(false)
  }, [mode])

  const typesById = useMemo(
    () => new Map(catalogTypes.map((type) => [type.id, type])),
    [catalogTypes],
  )
  const circuitMode = subject === 'physics' && hasCircuitItems(items, typesById)
  const use3d = mode !== '2d' && !failed
  const accent = LAB_ACCENTS[subject]

  const title =
    subject === 'physics'
      ? circuitMode
        ? t('workspace.circuitTitle')
        : items.length === 0
          ? t('workspace.physicsTitle')
          : t('workspace.mechanicsTitle')
      : subject === 'chemistry'
        ? t('workspace.chemistryTitle')
        : t('workspace.biologyTitle')

  const hint =
    subject === 'physics'
      ? circuitMode
        ? t('workspace.circuitHint')
        : items.length === 0
          ? t('workspace.physicsHint')
          : t('workspace.mechanicsHint')
      : subject === 'chemistry'
        ? t('workspace.chemistryHint')
        : t('workspace.biologyHint')

  return (
    <section className={`relative flex min-h-0 flex-1 flex-col overflow-hidden bg-white ${immersive ? 'rounded-none border-0 shadow-none' : 'rounded-2xl border border-slate-200 shadow-sm'}`}>
      {!immersive && <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border text-sm ${accent.badge}`}>
            {SUBJECT_ICONS[subject]}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-slate-800">{title}</h2>
            <p className="truncate text-[11px] text-slate-500">{hint}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {circuitMode && (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-500">
              {t('workspace.wires', { count: connections.length })}
            </span>
          )}
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${accent.badge}`}
          >
            {use3d ? t('toolbar.mode3d') : t('toolbar.mode2d')}
          </span>
        </div>
      </header>}

      <div className={`relative min-h-0 flex-1 overflow-hidden ${immersive ? 'bg-[#122235]' : 'bg-slate-50'}`}>
        {use3d ? (
          <BenchErrorBoundary onError={handleError}>
            <Suspense
              fallback={
                <div className="grid h-full place-items-center text-sm text-slate-500">
                  {t('common.loading')}
                </div>
              }
            >
              <Bench3D subject={subject} onError={handleError} />
            </Suspense>
          </BenchErrorBoundary>
        ) : (
          <Suspense
            fallback={
              <div className="grid h-full place-items-center text-sm text-slate-500">
                {t('common.loading')}
              </div>
            }
          >
            <CanvasBench />
          </Suspense>
        )}

        {use3d && (
          <div className={`pointer-events-none absolute left-3 z-10 max-w-xs rounded-xl border px-3 py-2 shadow-lg backdrop-blur ${immersive ? 'top-16 border-white/20 bg-[#071a33]/75 text-white' : 'top-3 border-slate-200 bg-white/95'}`}>
            <p className={`text-xs font-bold ${immersive ? 'text-white' : 'text-slate-800'}`}>{t('workspace.title3d')}</p>
            <p className={`mt-0.5 text-[11px] leading-snug ${immersive ? 'text-slate-200' : 'text-slate-500'}`}>{t('workspace.hint3d')}</p>
          </div>
        )}
      </div>

      {!immersive && <div className="shrink-0 border-t border-slate-200 bg-white p-2"><ExperimentControls /></div>}
      {immersive && subject !== 'physics' && <ExperimentControls />}
      {immersive && subject === 'physics' && (
        <div className="absolute bottom-4 left-1/2 z-20 w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 rounded-2xl border border-white/20 bg-[#071a33]/85 p-3 text-white shadow-xl backdrop-blur-md">
          <ExperimentControls />
        </div>
      )}
    </section>
  )
}
