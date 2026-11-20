import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import { api, ApiError } from '../../lib/api'
import type { Experiment, Subject } from '../../lib/types'
import { runSimulation } from '../../simulation'
import { useCatalog } from '../../store/catalog'
import { useExperiment } from '../../store/experiment'
import { useSession } from '../../store/session'
import { PeriodicTable } from './PeriodicTable'

const buttonClass =
  'rounded border border-[#2f6b45] px-2.5 py-1 text-xs font-semibold text-[#dff0e6] transition hover:bg-[#12503a] disabled:cursor-not-allowed disabled:opacity-40'

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export function Toolbar({ subject }: { subject: Subject }) {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const id = useExperiment((state) => state.id)
  const name = useExperiment((state) => state.name)
  const setName = useExperiment((state) => state.setName)
  const items = useExperiment((state) => state.items)
  const connections = useExperiment((state) => state.connections)
  const zoom = useExperiment((state) => state.zoom)
  const setZoom = useExperiment((state) => state.setZoom)
  const newExperiment = useExperiment((state) => state.newExperiment)
  const loadExperiment = useExperiment((state) => state.loadExperiment)
  const markSaved = useExperiment((state) => state.markSaved)
  const setResults = useExperiment((state) => state.setResults)
  const selectItem = useExperiment((state) => state.selectItem)

  const catalogTypes = useCatalog((state) => state.itemsBySubject[subject])
  const user = useSession((state) => state.user)
  const logout = useSession((state) => state.logout)
  const chemistry = subject === 'chemistry'

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [open, setOpen] = useState(false)
  const [periodicOpen, setPeriodicOpen] = useState(false)
  const [experiments, setExperiments] = useState<Experiment[]>([])
  const [openError, setOpenError] = useState<string | null>(null)
  const toolbarButtonClass = chemistry
    ? 'rounded border border-blue-500/70 px-2.5 py-1 text-xs font-semibold text-blue-50 transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40'
    : buttonClass

  const handleNew = (): void => {
    if (!window.confirm(t('toolbar.newConfirm'))) return
    newExperiment(subject)
  }

  const handleSave = async (): Promise<void> => {
    setSaveStatus('saving')
    try {
      const payload = {
        name: name.trim() || t('toolbar.untitled'),
        subject,
        items,
        connections,
      }
      const saved = id ? await api.updateExperiment(id, payload) : await api.createExperiment(payload)
      markSaved(saved)
      setSaveStatus('saved')
      window.setTimeout(() => setSaveStatus('idle'), 2000)
    } catch {
      setSaveStatus('error')
    }
  }

  const handleRun = (): void => {
    const typeMap = Object.fromEntries((catalogTypes ?? []).map((type) => [type.id, type]))
    const now = new Date().toISOString()
    const experiment: Experiment = {
      id: id ?? 'unsaved',
      ownerId: user?.id ?? '',
      name,
      subject,
      items,
      connections,
      createdAt: now,
      updatedAt: now,
    }
    setResults(runSimulation(experiment, typeMap))
  }

  const handleReset = (): void => {
    setResults(null)
    selectItem(null)
    setZoom(1)
  }

  const openExperiments = async (): Promise<void> => {
    setOpen(true)
    setOpenError(null)
    try {
      const list = await api.listExperiments()
      setExperiments(list.filter((experiment) => experiment.subject === subject))
    } catch (error) {
      setOpenError(error instanceof ApiError ? error.message : t('errors.generic'))
    }
  }

  const handleOpen = (experiment: Experiment): void => {
    loadExperiment(experiment)
    setOpen(false)
  }

  const handleLogout = (): void => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className={`shrink-0 px-3 py-2 text-white ${chemistry ? 'bg-gradient-to-r from-[#0b1c42] via-[#123b78] to-[#1d4ed8]' : 'bg-[#0b3d2c]'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => navigate('/subjects')}
          title={t('subjects.title')}
          className={chemistry ? toolbarButtonClass : 'rounded border border-[#2f6b45] px-2 py-1 text-sm font-bold text-[#cfe9da] hover:bg-[#12503a]'}
        >
          ←
        </button>

        <span
          className={`hidden text-[10px] font-semibold uppercase tracking-[0.25em] sm:inline ${chemistry ? 'text-cyan-200' : 'text-[#9fd3b4]'}`}
        >
          {t('app.name')}
        </span>

        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-label={t('toolbar.untitled')}
          className={`w-40 rounded border px-2 py-1 text-sm text-white outline-none sm:w-56 ${chemistry ? 'border-blue-500 bg-blue-950/40 focus:border-cyan-300' : 'border-[#2f6b45] bg-[#12503a] focus:border-[#9fd3b4]'}`}
        />

        <div className="flex items-center gap-1">
          <button type="button" className={toolbarButtonClass} onClick={handleNew}>
            {t('toolbar.new')}
          </button>
          <button type="button" className={toolbarButtonClass} onClick={() => void openExperiments()}>
            {t('toolbar.open')}
          </button>
          <button
            type="button"
            className={toolbarButtonClass}
            onClick={() => void handleSave()}
            disabled={saveStatus === 'saving'}
          >
            {saveStatus === 'saving' ? t('toolbar.saving') : t('toolbar.save')}
          </button>
          <button
            type="button"
            onClick={handleRun}
            className={`rounded px-2.5 py-1 text-xs font-bold transition ${chemistry ? 'bg-cyan-300 text-blue-950 hover:bg-cyan-200' : 'bg-[#ffd400] text-[#0b3d2c] hover:bg-[#e6bf00]'}`}
          >
            {t('toolbar.run')}
          </button>
          <button type="button" className={toolbarButtonClass} disabled title={t('toolbar.stopHint')}>
            {t('toolbar.stop')}
          </button>
          <button type="button" className={toolbarButtonClass} onClick={handleReset}>
            {t('toolbar.reset')}
          </button>
          {chemistry && (
            <button
              type="button"
              onClick={() => setPeriodicOpen(true)}
              className="rounded bg-fuchsia-400 px-2.5 py-1 text-xs font-bold text-fuchsia-950 transition hover:bg-fuchsia-300"
            >
              {t('toolbar.periodicTable')}
            </button>
          )}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {saveStatus === 'saved' && (
            <span className={`text-[11px] font-semibold ${chemistry ? 'text-cyan-200' : 'text-[#9fd3b4]'}`}>{t('toolbar.saved')}</span>
          )}
          {saveStatus === 'error' && (
            <span className="text-[11px] font-semibold text-[#ffb4b4]">{t('errors.generic')}</span>
          )}

          <div className="flex items-center gap-1">
            <button
              type="button"
              className={toolbarButtonClass}
              title={t('toolbar.zoomOut')}
              onClick={() => setZoom(zoom - 0.1)}
            >
              -
            </button>
            <span className={`w-10 text-center text-[11px] ${chemistry ? 'text-blue-100' : 'text-[#cfe9da]'}`}>{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className={toolbarButtonClass}
              title={t('toolbar.zoomIn')}
              onClick={() => setZoom(zoom + 0.1)}
            >
              +
            </button>
          </div>

          {chemistry ? <LanguageSwitcher variant="blue" /> : <LanguageSwitcher dark />}

          {user && (
            <span className={`hidden text-[11px] md:inline ${chemistry ? 'text-blue-100' : 'text-[#cfe9da]'}`}>
              {user.name}
            </span>
          )}
          <button type="button" className={toolbarButtonClass} onClick={handleLogout}>
            {t('common.logout')}
          </button>
        </div>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="presentation"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[75vh] w-full max-w-lg overflow-auto rounded-xl border border-[#d6e2da] bg-white p-5 text-[#0b3d2c] shadow-xl"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{t('toolbar.openTitle')}</h2>
              <button
                type="button"
                className="rounded border border-[#c7d8cd] px-2 py-1 text-xs font-semibold text-[#2f6b45]"
                onClick={() => setOpen(false)}
              >
                {t('common.close')}
              </button>
            </div>

            {openError && <p className="mt-4 text-sm text-[#a12d2d]">{openError}</p>}

            {!openError && experiments.length === 0 && (
              <p className="mt-4 text-sm text-[#4b6b5a]">{t('toolbar.noExperiments')}</p>
            )}

            <ul className="mt-4 space-y-2">
              {experiments.map((experiment) => (
                <li key={experiment.id}>
                  <button
                    type="button"
                    onClick={() => handleOpen(experiment)}
                    className="w-full rounded-lg border border-[#d6e2da] px-4 py-3 text-left transition hover:border-[#2f6b45] hover:bg-[#eef6f1]"
                  >
                    <span className="block text-sm font-semibold">{experiment.name}</span>
                    <span className="mt-1 block text-[11px] text-[#4b6b5a]">
                      {new Date(experiment.updatedAt).toLocaleString()} · {experiment.items.length} items
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {periodicOpen && chemistry && <PeriodicTable onClose={() => setPeriodicOpen(false)} />}
    </header>
  )
}
