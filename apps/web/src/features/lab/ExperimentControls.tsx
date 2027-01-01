import { useTranslation } from 'react-i18next'
import { useCatalog } from '../../store/catalog'
import { useExperiment, type SimulationSpeed } from '../../store/experiment'
import { useSession } from '../../store/session'
import { createRunResult } from './runExperiment'

const STATUS_KEYS = {
  ready: 'workspace.ready',
  running: 'workspace.running',
  paused: 'workspace.paused',
  completed: 'results.completed',
  failed: 'results.failed',
} as const

const SPEEDS: SimulationSpeed[] = [1, 2, 5, 10, 30]

export function ExperimentControls() {
  const { t } = useTranslation()
  const id = useExperiment((state) => state.id)
  const name = useExperiment((state) => state.name)
  const subject = useExperiment((state) => state.subject)
  const items = useExperiment((state) => state.items)
  const connections = useExperiment((state) => state.connections)
  const runState = useExperiment((state) => state.runState)
  const runProgress = useExperiment((state) => state.runProgress)
  const simulationSpeed = useExperiment((state) => state.simulationSpeed)
  const startRun = useExperiment((state) => state.startRun)
  const pauseRun = useExperiment((state) => state.pauseRun)
  const resumeRun = useExperiment((state) => state.resumeRun)
  const resetRun = useExperiment((state) => state.resetRun)
  const loadNeutralisationDemo = useExperiment((state) => state.loadNeutralisationDemo)
  const setSimulationSpeed = useExperiment((state) => state.setSimulationSpeed)
  const catalogTypes = useCatalog((state) => state.itemsBySubject[subject])
  const ownerId = useSession((state) => state.user?.id ?? '')

  const handleRun = (): void => {
    startRun(
      createRunResult({
        subject,
        id,
        name,
        ownerId,
        items,
        connections,
        catalogTypes,
      }),
    )
  }

  if (subject === 'physics') {
    return (
      <div className="space-y-2">
        <button
          type="button"
          className="w-full rounded-lg bg-[#2563eb] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#1d4ed8] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={runState === 'running'}
          onClick={handleRun}
        >
          {t('toolbar.run')}
        </button>
        <div className="flex items-center justify-between text-xs text-[#64748b]">
          <span>{t('results.status')}</span>
          <span className="font-semibold text-[#334155]">{t(STATUS_KEYS[runState])}</span>
          {runState === 'completed' || runState === 'failed' ? (
            <button type="button" className="font-semibold text-[#2563eb]" onClick={resetRun}>
              {t('toolbar.reset')}
            </button>
          ) : null}
        </div>
      </div>
    )
  }

  const buttonClass =
    'rounded border border-[#bfd4f5] bg-white/95 px-2.5 py-1 text-xs font-semibold text-[#172554] transition hover:bg-[#e8f0ff] disabled:cursor-not-allowed disabled:opacity-40'

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 p-3">
      <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg bg-white/90 p-1 shadow-lg">
        {subject === 'chemistry' ? (
          <button
            type="button"
            className={buttonClass}
            onClick={() => loadNeutralisationDemo(t('actions.neutralisationDemoName'))}
          >
            {t('actions.neutralisationDemo')}
          </button>
        ) : null}
        <button type="button" className={buttonClass} disabled={runState === 'running'} onClick={handleRun}>
          {subject === 'chemistry' ? t('actions.startReaction') : t('toolbar.run')}
        </button>
        <button type="button" className={buttonClass} disabled={runState !== 'running'} onClick={pauseRun}>
          {t('workspace.pause')}
        </button>
        <button type="button" className={buttonClass} disabled={runState !== 'paused'} onClick={resumeRun}>
          {t('workspace.resume')}
        </button>
        <button type="button" className={buttonClass} onClick={resetRun}>
          {t('toolbar.reset')}
        </button>
        <span className="mx-1 h-4 w-px bg-[#cbd5e1]" />
        {SPEEDS.map((speed) => (
          <button
            key={speed}
            type="button"
            className={`${buttonClass} ${simulationSpeed === speed ? 'border-[#2563eb] bg-[#dce9ff]' : ''}`}
            onClick={() => setSimulationSpeed(speed)}
            title={t('actions.accelerate')}
          >
            {speed}x
          </button>
        ))}
      </div>

      <div className="pointer-events-auto flex items-center gap-2 rounded-lg bg-white/90 px-2.5 py-1.5 text-xs shadow-lg">
        <span className={`h-2 w-2 rounded-full ${runState === 'running' ? 'animate-pulse bg-[#22c55e]' : runState === 'failed' ? 'bg-[#ef4444]' : 'bg-[#2563eb]'}`} />
        <span className="font-semibold text-[#536b91]">{t('results.status')}</span>
        <span className="font-bold text-[#172554]">{t(STATUS_KEYS[runState])}</span>
        {(runState === 'running' || runState === 'paused') && (
          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-[#e2e8f0]">
            <span
              className={`block h-full rounded-full ${runState === 'paused' ? 'bg-[#f59e0b]' : 'bg-[#22c55e]'}`}
              style={{ width: `${Math.round(runProgress * 100)}%` }}
            />
          </span>
        )}
      </div>
    </div>
  )
}
