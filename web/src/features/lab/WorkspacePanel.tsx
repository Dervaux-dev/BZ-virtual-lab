import { Component, lazy, Suspense, useCallback, useEffect, useState } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CanvasBench } from './CanvasBench'
import { ExperimentControls } from './ExperimentControls'
import { useExperiment } from '../../store/experiment'
import { useRenderMode } from '../../store/renderMode'

const Bench3D = lazy(() => import('./Bench3D').then((module) => ({ default: module.Bench3D })))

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

export function WorkspacePanel() {
  const { t } = useTranslation()
  const subject = useExperiment((state) => state.subject)
  const chemistry = subject === 'chemistry'
  const physicsDashboard = subject === 'physics'
  const mode = useRenderMode((state) => state.mode)
  const [failed, setFailed] = useState(false)
  const handleError = useCallback(() => setFailed(true), [])

  useEffect(() => {
    setFailed(false)
  }, [mode])

  const use3d = subject !== 'physics' && mode === '3d' && !failed

  return (
    <section className={`flex min-w-0 flex-col bg-white ${physicsDashboard ? 'overflow-hidden rounded-xl border border-[#e2e8f0]' : `min-h-[320px] ${chemistry ? '' : 'border-r border-[#d6e2da]'}`}`}>
      <header className={`border-b px-3 py-2 ${physicsDashboard ? 'border-[#e2e8f0] bg-white' : chemistry ? 'border-[#d5e3fb] bg-[#dce9ff]' : 'border-[#d6e2da] bg-[#e6efe9]'}`}>
        <h2 className={`text-xs font-bold uppercase tracking-widest ${chemistry ? 'text-[#1d4ed8]' : physicsDashboard ? 'text-[#0f172a]' : 'text-[#2f6b45]'}`}>
          {t('panels.workspace')}
        </h2>
      </header>
      <div className={`relative overflow-hidden ${physicsDashboard ? 'h-[min(55vh,520px)] min-h-[300px]' : 'min-h-0 flex-1'}`}>
        {use3d ? (
          <BenchErrorBoundary onError={handleError}>
            <Suspense fallback={<CanvasBench />}>
              <Bench3D subject={subject} onError={handleError} />
            </Suspense>
          </BenchErrorBoundary>
        ) : (
          <CanvasBench />
        )}

        {!physicsDashboard && <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-lg bg-white/85 px-3 py-2 shadow">
          <p className="text-xs font-bold text-[#172554]">{t(use3d ? 'workspace.title3d' : 'panels.workspace')}</p>
          <p className="text-[11px] text-[#536b91]">{t(use3d ? 'workspace.hint3d' : 'workspace.hint')}</p>
        </div>}

        {physicsDashboard && (
          <div className="border-t border-[#e2e8f0] p-3">
            <p className="mb-2 text-xs text-[#64748b]">{t('workspace.hint')}</p>
            <ExperimentControls />
          </div>
        )}
        {!physicsDashboard && <ExperimentControls />}
      </div>
    </section>
  )
}
