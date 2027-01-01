import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Subject } from '../../lib/types'
import { useRenderMode } from '../../store/renderMode'
import { LAB_ACCENTS } from './labTheme'
import { LibraryPanel } from './LibraryPanel'
import { PropertiesPanel } from './PropertiesPanel'
import { WorkspacePanel } from './WorkspacePanel'

// chart.js (~60KB gz) is only needed once results are actually shown; on
// phones the results strip stays hidden until the sheet is opened, so load
// it on demand instead of on every lab entry.
const ResultsPanel = lazy(() => import('./ResultsPanel').then((module) => ({ default: module.ResultsPanel })))

function ResultsFallback() {
  const { t } = useTranslation()
  return (
    <div className="flex h-full min-h-[120px] items-center justify-center text-xs text-slate-400">
      {t('common.loading')}
    </div>
  )
}

type MobilePanel = 'library' | 'inspector' | 'results'

function ImmersiveDrawer({
  title,
  side,
  onClose,
  children,
}: {
  title: string
  side: 'left' | 'right' | 'bottom'
  onClose(): void
  children: ReactNode
}) {
  const { t } = useTranslation()
  const sideClass = side === 'left'
    ? 'left-3 top-16 w-[min(19rem,calc(100vw-1.5rem))]'
    : side === 'right'
      ? 'right-3 top-16 w-[min(21rem,calc(100vw-1.5rem))]'
      : 'bottom-16 left-3 right-3 mx-auto w-[min(54rem,calc(100vw-1.5rem))]'
  const bodyClass = side === 'bottom' ? 'h-[min(34vh,17rem)]' : 'h-[min(72vh,42rem)]'

  return (
    <section className={`absolute z-30 overflow-hidden rounded-2xl border border-white/20 bg-white/95 shadow-[0_24px_70px_rgba(2,6,23,0.48)] backdrop-blur-xl ${sideClass}`}>
      <header className="flex h-11 items-center justify-between gap-3 bg-[#071a33]/95 px-3 text-white">
        <h2 className="text-xs font-bold uppercase tracking-[0.16em]">{title}</h2>
        <button type="button" onClick={onClose} className="rounded-md border border-white/20 px-2.5 py-1 text-xs font-semibold hover:bg-white/10">{t('common.close')}</button>
      </header>
      <div className={`min-h-0 overflow-hidden ${bodyClass}`}>{children}</div>
    </section>
  )
}

function MobileSheet({
  title,
  accent,
  onClose,
  children,
}: {
  title: string
  accent: string
  onClose(): void
  children: ReactNode
}) {
  const { t } = useTranslation()

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end bg-slate-950/50 backdrop-blur-sm lg:hidden"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="bz-sheet-in flex max-h-[86dvh] min-h-[45dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${accent}`} />
            <h2 className="text-sm font-bold text-slate-800">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            {t('common.close')}
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
      </section>
    </div>
  )
}

export function LabWorkspace({ subject }: { subject: Subject }) {
  const { t } = useTranslation()
  const renderMode = useRenderMode((state) => state.mode)
  const [panel, setPanel] = useState<MobilePanel | null>(null)
  const accent = LAB_ACCENTS[subject]

  // Mount the desktop results strip only on md+ screens; on phones it is
  // replaced by the bottom sheet, so chart.js stays unloaded until asked for.
  const [showDesktopResults, setShowDesktopResults] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true
    return window.matchMedia('(min-width: 768px)').matches
  })
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(min-width: 768px)')
    const onChange = (event: MediaQueryListEvent) => setShowDesktopResults(event.matches)
    // addListener keeps old Android WebViews working.
    if (typeof query.addEventListener === 'function') query.addEventListener('change', onChange)
    else query.addListener(onChange)
    return () => {
      if (typeof query.removeEventListener === 'function') query.removeEventListener('change', onChange)
      else query.removeListener(onChange)
    }
  }, [])

  const panelTitle =
    panel === 'library' ? t('panels.library') : panel === 'inspector' ? t('panels.properties') : t('panels.results')

  if (renderMode !== '2d') {
    const setImmersivePanel = (next: MobilePanel): void => setPanel((current) => current === next ? null : next)
    return (
      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#071a33]">
        <WorkspacePanel subject={subject} immersive />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <span className={`rounded-xl border border-white/20 bg-[#071a33]/85 px-3 py-2 text-xs font-bold uppercase tracking-[0.12em] text-white shadow-lg backdrop-blur-md ${accent.badge}`}>
              {t(`subjects.${subject}`)}
            </span>
            <button type="button" aria-pressed={panel === 'library'} onClick={() => setImmersivePanel('library')} className="rounded-xl border border-white/20 bg-[#071a33]/85 px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md transition hover:bg-[#12305a]">
              {t('panels.library')}
            </button>
          </div>
          <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
            <button type="button" aria-pressed={panel === 'inspector'} onClick={() => setImmersivePanel('inspector')} className="rounded-xl border border-white/20 bg-[#071a33]/85 px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md transition hover:bg-[#12305a]">
              {t('panels.properties')}
            </button>
            <button type="button" aria-pressed={panel === 'results'} onClick={() => setImmersivePanel('results')} className="rounded-xl border border-white/20 bg-[#071a33]/85 px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md transition hover:bg-[#12305a]">
              {t('panels.results')}
            </button>
          </div>
        </div>

        {panel === 'library' && <ImmersiveDrawer title={t('panels.library')} side="left" onClose={() => setPanel(null)}><LibraryPanel subject={subject} /></ImmersiveDrawer>}
        {panel === 'inspector' && <ImmersiveDrawer title={t('panels.properties')} side="right" onClose={() => setPanel(null)}><PropertiesPanel subject={subject} /></ImmersiveDrawer>}
        {panel === 'results' && <Suspense fallback={<ResultsFallback />}><ImmersiveDrawer title={t('panels.results')} side="bottom" onClose={() => setPanel(null)}><ResultsPanel /></ImmersiveDrawer></Suspense>}
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-slate-100">
      <div className="bz-scrollbar flex shrink-0 items-center gap-2 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 lg:hidden">
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] ${accent.badge}`}>
          {t(`subjects.${subject}`)}
        </span>
        <button
          type="button"
          onClick={() => setPanel('library')}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 md:hidden"
        >
          {t('panels.library')}
        </button>
        <button
          type="button"
          onClick={() => setPanel('inspector')}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 lg:hidden"
        >
          {t('panels.properties')}
        </button>
        <button
          type="button"
          onClick={() => setPanel('results')}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 md:hidden"
        >
          {t('panels.results')}
        </button>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] lg:grid-cols-[280px_minmax(0,1fr)_340px]">
        <aside className="hidden min-h-0 flex-col border-r border-slate-200 bg-white md:flex">
          <LibraryPanel subject={subject} />
        </aside>

        <main className="flex min-h-0 min-w-0 flex-col p-2">
          <WorkspacePanel subject={subject} />
        </main>

        <aside className="hidden min-h-0 flex-col border-l border-slate-200 bg-white lg:flex">
          <PropertiesPanel subject={subject} />
        </aside>
      </div>

      {showDesktopResults && (
        <div className="hidden h-[230px] shrink-0 border-t border-slate-200 bg-white md:block">
          <Suspense fallback={<ResultsFallback />}>
            <ResultsPanel />
          </Suspense>
        </div>
      )}

      {panel && (
        <MobileSheet title={panelTitle} accent={accent.solid} onClose={() => setPanel(null)}>
          {panel === 'library' && <LibraryPanel subject={subject} />}
          {panel === 'inspector' && <PropertiesPanel subject={subject} />}
          {panel === 'results' && (
            <Suspense fallback={<ResultsFallback />}>
              <ResultsPanel />
            </Suspense>
          )}
        </MobileSheet>
      )}
    </div>
  )
}
