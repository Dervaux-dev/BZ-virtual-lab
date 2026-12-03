import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import { api, ApiError } from '../../lib/api'
import type { Experiment, Subject } from '../../lib/types'
import { useExperiment } from '../../store/experiment'
import { useRenderMode } from '../../store/renderMode'
import { useSession } from '../../store/session'
import { PeriodicTable } from './PeriodicTable'

const buttonClass =
  'rounded-lg border border-[#cbd2f7] px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40'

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
  const renderMode = useRenderMode((state) => state.mode)
  const toggleRenderMode = useRenderMode((state) => state.toggleMode)

  const user = useSession((state) => state.user)
  const isGuest = useSession((state) => state.isGuest)
  const logout = useSession((state) => state.logout)
  const chemistry = subject === 'chemistry'
  const physicsDashboard = subject === 'physics'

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
    <header className={`shrink-0 px-3 py-2 text-white ${physicsDashboard ? 'bg-[#422006]' : chemistry ? 'bg-gradient-to-r from-[#6268d9] via-[#5359c4] to-[#767cf0]' : 'bg-[#6268d9]'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => navigate('/subjects')}
          title={t('subjects.title')}
          className="rounded-lg border border-[#cbd2f7] px-2 py-1 text-sm font-bold text-white hover:bg-white/10"
        >
          ←
        </button>

        <span
          className={`${physicsDashboard ? 'inline text-[10px] font-semibold uppercase tracking-[0.2em] text-yellow-300' : `hidden text-[10px] font-semibold uppercase tracking-[0.25em] sm:inline ${chemistry ? 'text-cyan-200' : 'text-[#9fd3b4]'}`}`}
        >
          {physicsDashboard ? 'BZ LAB' : t('app.name')}
        </span>
        {physicsDashboard && (
          <span className="text-sm font-bold text-white">{t('subjects.physics')}</span>
        )}

        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-label={t('toolbar.untitled')}
          className={`${physicsDashboard ? 'w-32 shrink-0 sm:w-56' : 'w-40 sm:w-56'} rounded-lg border px-2 py-1 text-sm text-white outline-none ${chemistry ? 'border-[#cbd2f7] bg-white/10 focus:border-white' : 'border-[#cbd2f7] bg-white/10 focus:border-white'}`}
        />

        <div className="flex shrink-0 items-center gap-1">
          <button type="button" className={toolbarButtonClass} onClick={handleNew}>
            {t('toolbar.new')}
          </button>
          <button
            type="button"
            className={toolbarButtonClass}
            onClick={() => void openExperiments()}
            disabled={isGuest}
            title={isGuest ? t('billing.guestNoSave') : undefined}
          >
            {t('toolbar.open')}
          </button>
          <button
            type="button"
            className={toolbarButtonClass}
            onClick={() => void handleSave()}
            disabled={isGuest || saveStatus === 'saving'}
            title={isGuest ? t('billing.guestNoSave') : undefined}
          >
            {saveStatus === 'saving' ? t('toolbar.saving') : t('toolbar.save')}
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

        <div className={`${physicsDashboard ? 'w-full justify-end sm:ml-auto sm:w-auto' : 'ml-auto'} flex flex-wrap items-center gap-2`}>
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

          {!physicsDashboard && <button
            type="button"
            className={toolbarButtonClass}
            title={t('toolbar.renderMode')}
            onClick={toggleRenderMode}
          >
            {renderMode === '3d' ? t('toolbar.mode3d') : t('toolbar.mode2d')}
          </button>}

          {!physicsDashboard && (chemistry ? <LanguageSwitcher variant="blue" /> : <LanguageSwitcher dark />)}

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
