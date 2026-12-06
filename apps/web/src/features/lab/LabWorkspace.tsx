import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Subject } from '../../lib/types'
import { LAB_ACCENTS } from './labTheme'
import { LibraryPanel } from './LibraryPanel'
import { PropertiesPanel } from './PropertiesPanel'
import { ResultsPanel } from './ResultsPanel'
import { WorkspacePanel } from './WorkspacePanel'

type MobilePanel = 'library' | 'inspector' | 'results'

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
  const [panel, setPanel] = useState<MobilePanel | null>(null)
  const accent = LAB_ACCENTS[subject]

  const panelTitle =
    panel === 'library' ? t('panels.library') : panel === 'inspector' ? t('panels.properties') : t('panels.results')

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

      <div className="hidden h-[230px] shrink-0 border-t border-slate-200 bg-white md:block">
        <ResultsPanel />
      </div>

      {panel && (
        <MobileSheet title={panelTitle} accent={accent.solid} onClose={() => setPanel(null)}>
          {panel === 'library' && <LibraryPanel subject={subject} />}
          {panel === 'inspector' && <PropertiesPanel subject={subject} />}
          {panel === 'results' && <ResultsPanel />}
        </MobileSheet>
      )}
    </div>
  )
}
