import { Component, Suspense, lazy, useCallback, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import type { DepartmentId } from './LabHub3D'

const LabHub3D = lazy(() => import('./LabHub3D').then((module) => ({ default: module.LabHub3D })))

interface HubBoundaryProps {
  children: ReactNode
  onError(): void
}

class HubBoundary extends Component<HubBoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    this.props.onError()
    console.warn('3D lab hub failed, showing fallback department cards', info.componentStack ?? '', error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

interface StationMeta {
  id: DepartmentId
  route: string
  accent: string
  border: string
  glow: string
  text: string
  chip: string
  button: string
  icon: string
  extras: Array<{ labelKey: string; route: string }>
}

const STATIONS: StationMeta[] = [
  {
    id: 'chemistry',
    route: '/practical/fractional-distillation',
    accent: '#f59e0b',
    border: 'border-amber-400/40',
    glow: 'shadow-[0_0_50px_rgba(245,158,11,0.16)]',
    text: 'text-amber-200',
    chip: 'bg-amber-400/15 text-amber-200 border-amber-400/30',
    button: 'bg-amber-400 text-slate-950 hover:bg-amber-300',
    icon: '⚗️',
    extras: [{ labelKey: 'hub.extras.chemistryLab', route: '/lab/chemistry' }],
  },
  {
    id: 'biology',
    route: '/workstations/biology-microscope',
    accent: '#22c55e',
    border: 'border-emerald-400/40',
    glow: 'shadow-[0_0_50px_rgba(34,197,94,0.16)]',
    text: 'text-emerald-200',
    chip: 'bg-emerald-400/15 text-emerald-200 border-emerald-400/30',
    button: 'bg-emerald-400 text-slate-950 hover:bg-emerald-300',
    icon: '🔬',
    extras: [{ labelKey: 'hub.extras.biologyLab', route: '/lab/biology' }],
  },
  {
    id: 'physics',
    route: '/workstations/physics-circuit',
    accent: '#38bdf8',
    border: 'border-sky-400/40',
    glow: 'shadow-[0_0_50px_rgba(56,189,248,0.16)]',
    text: 'text-sky-200',
    chip: 'bg-sky-400/15 text-sky-200 border-sky-400/30',
    button: 'bg-sky-400 text-slate-950 hover:bg-sky-300',
    icon: '⚡',
    extras: [{ labelKey: 'hub.extras.physicsLab', route: '/lab/physics' }],
  },
]

const STATION_BY_ID = Object.fromEntries(STATIONS.map((station) => [station.id, station])) as Record<
  DepartmentId,
  StationMeta
>

export function LabHubPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [selected, setSelected] = useState<DepartmentId>('biology')
  const [webglUnavailable, setWebglUnavailable] = useState(false)

  const labels = useMemo<Record<DepartmentId, string>>(
    () => ({
      chemistry: t('hub.departments.chemistry'),
      biology: t('hub.departments.biology'),
      physics: t('hub.departments.physics'),
    }),
    [t],
  )

  const handleUnavailable = useCallback(() => setWebglUnavailable(true), [])

  const enterStation = useCallback(
    (id: DepartmentId) => {
      navigate(STATION_BY_ID[id].route)
    },
    [navigate],
  )

  const active = STATION_BY_ID[selected]

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div
        className="pointer-events-none fixed inset-0 opacity-80"
        style={{
          background:
            'radial-gradient(1100px 560px at 15% -10%, rgba(245,158,11,0.12), transparent 60%), radial-gradient(1000px 520px at 50% 0%, rgba(34,197,94,0.1), transparent 62%), radial-gradient(1100px 560px at 88% -6%, rgba(56,189,248,0.14), transparent 60%)',
        }}
      />

      <header className="relative border-b border-slate-800/80 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span
              className="grid h-10 w-10 place-items-center rounded-2xl border border-cyan-400/40 bg-cyan-400/10 text-lg shadow-[0_0_24px_rgba(34,211,238,0.25)]"
              aria-hidden
            >
              🧪
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-300">
                {t('hub.kicker')}
              </p>
              <p className="text-sm font-bold text-white">{t('app.name')}</p>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/subjects')}
              className="rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              {t('hub.backSubjects')}
            </button>
            <LanguageSwitcher variant="slate" />
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="max-w-3xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-cyan-300">
            {t('hub.kicker')}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {t('hub.title')}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400 sm:text-base">{t('hub.subtitle')}</p>
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-12">
          <section className="lg:col-span-8">
            {webglUnavailable ? (
              <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
                <div className="flex items-start gap-3 rounded-2xl border border-dashed border-slate-700 bg-slate-950/60 p-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-cyan-400/10 text-xl" aria-hidden>
                    🧭
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-white">{t('hub.fallbackTitle')}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-slate-400">{t('hub.fallbackBody')}</p>
                  </div>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {STATIONS.map((station) => (
                    <button
                      key={station.id}
                      type="button"
                      onClick={() => enterStation(station.id)}
                      className={`flex flex-col rounded-2xl border ${station.border} bg-slate-900/70 p-4 text-left transition hover:-translate-y-0.5 hover:bg-slate-900 ${station.glow}`}
                    >
                      <span className="text-2xl" aria-hidden>
                        {station.icon}
                      </span>
                      <span className={`mt-2 text-base font-bold ${station.text}`}>
                        {t(`hub.departments.${station.id}`)}
                      </span>
                      <span className="mt-1 flex-1 text-xs leading-relaxed text-slate-400">
                        {t(`hub.stations.${station.id}.tagline`)}
                      </span>
                      <span className="mt-3 text-xs font-bold uppercase tracking-[0.14em] text-slate-200">
                        {t('hub.enter')} →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <HubBoundary onError={handleUnavailable}>
                <Suspense
                  fallback={
                    <div className="grid h-[460px] place-items-center rounded-3xl border border-slate-800 bg-slate-950 text-sm text-slate-400 sm:h-[560px] lg:h-[600px]">
                      {t('common.loading')}
                    </div>
                  }
                >
                  <LabHub3D
                    selected={selected}
                    labels={labels}
                    onSelect={setSelected}
                    onEnter={enterStation}
                    onUnavailable={handleUnavailable}
                  />
                </Suspense>
              </HubBoundary>
            )}

            {/* Department switcher - also the primary touch / keyboard fallback */}
            <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                  {t('hub.chooseDepartment')}
                </h2>
                <p className="hidden text-[11px] text-slate-500 sm:block">{t('hub.keyboardHint')}</p>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {STATIONS.map((station, index) => {
                  const activeStation = station.id === selected
                  return (
                    <button
                      key={station.id}
                      type="button"
                      onClick={() => setSelected(station.id)}
                      onDoubleClick={() => enterStation(station.id)}
                      aria-pressed={activeStation}
                      className={[
                        'flex min-h-[58px] items-center gap-3 rounded-xl border px-3 py-2 text-left transition',
                        activeStation
                          ? `${station.border} bg-slate-900 ${station.glow}`
                          : 'border-slate-800 bg-slate-950/50 hover:border-slate-600',
                      ].join(' ')}
                    >
                      <span className="text-xl" aria-hidden>
                        {station.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-sm font-bold ${activeStation ? station.text : 'text-slate-200'}`}>
                          {t(`hub.departments.${station.id}`)}
                        </span>
                        <span className="block truncate text-[11px] text-slate-400">
                          {t(`hub.stations.${station.id}.short`)}
                        </span>
                      </span>
                      <span className="rounded-md border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] font-bold text-slate-400">
                        {index + 1}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </section>

          {/* Selected department panel */}
          <aside className="lg:col-span-4">
            <div
              className={`relative overflow-hidden rounded-3xl border ${active.border} bg-slate-900/70 p-5 sm:p-6 ${active.glow}`}
            >
              <div
                className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full opacity-30 blur-3xl"
                style={{ backgroundColor: active.accent }}
              />
              <div className="relative">
                <span
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] ${active.chip}`}
                >
                  <span aria-hidden>{active.icon}</span>
                  {t(`hub.departments.${active.id}`)}
                </span>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-white">
                  {t(`hub.stations.${active.id}.name`)}
                </h2>
                <p className={`mt-1 text-sm font-semibold ${active.text}`}>
                  {t(`hub.stations.${active.id}.tagline`)}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-400">
                  {t(`hub.stations.${active.id}.description`)}
                </p>

                <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950/60 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                    {t('hub.atThisStation')}
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {['1', '2', '3'].map((point) => (
                      <li key={point} className="flex items-start gap-2 text-xs leading-relaxed text-slate-300">
                        <span
                          className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: active.accent }}
                        />
                        {t(`hub.stations.${active.id}.points.${point}`)}
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => enterStation(active.id)}
                  className={`mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-5 text-sm font-bold transition ${active.button}`}
                >
                  {t(`hub.stations.${active.id}.cta`)} →
                </button>

                <div className="mt-3 flex flex-wrap gap-2">
                  {active.extras.map((extra) => (
                    <button
                      key={extra.route}
                      type="button"
                      onClick={() => navigate(extra.route)}
                      className="min-h-9 rounded-xl border border-slate-700 bg-slate-950/60 px-3 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
                    >
                      {t(extra.labelKey)}
                    </button>
                  ))}
                  <span className="inline-flex min-h-9 items-center rounded-xl border border-slate-800 px-3 text-[11px] text-slate-500">
                    {t(`hub.stations.${active.id}.level`)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                {t('hub.flowTitle')}
              </p>
              <ol className="mt-3 space-y-2.5">
                {['hub.flow.choose', 'hub.flow.inspect', 'hub.flow.experiment'].map((key, index) => (
                  <li key={key} className="flex items-center gap-3 text-xs text-slate-300">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-slate-700 bg-slate-950 text-[10px] font-bold text-cyan-200">
                      {index + 1}
                    </span>
                    {t(key)}
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500 lg:hidden">{t('hub.touchHint')}</p>
      </main>
    </div>
  )
}
