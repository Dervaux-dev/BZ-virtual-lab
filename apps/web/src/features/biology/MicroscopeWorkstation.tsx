import { Component, lazy, Suspense, useCallback, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import { SpecimenField } from './SpecimenField'
import {
  OBJECTIVES,
  SPECIMENS,
  SPECIMEN_IDS,
  STAINS,
  nextOf,
  type Objective,
  type SpecimenId,
  type StainId,
} from './specimens'

const Microscope3D = lazy(() =>
  import('./Microscope3D').then((module) => ({ default: module.Microscope3D })),
)

interface BoundaryProps {
  children: ReactNode
  onError(): void
}

class MicroscopeBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    this.props.onError()
    console.warn('3D microscope view failed, falling back to 2D controls', info.componentStack ?? '', error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

const OBJECTIVE_SWATCH: Record<Objective, string> = {
  '40x': 'bg-red-500',
  '100x': 'bg-yellow-400',
  '400x': 'bg-sky-400',
  '1000x': 'bg-slate-100',
}

export function MicroscopeWorkstation() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [specimenId, setSpecimenId] = useState<SpecimenId>('onion')
  const [objective, setObjective] = useState<Objective>('40x')
  const [focus, setFocus] = useState(100)
  const [lightOn, setLightOn] = useState(true)
  const [stain, setStain] = useState<StainId>(SPECIMENS.onion.recommendedStain)
  const [showLabels, setShowLabels] = useState(true)
  const [selectedKey, setSelectedKey] = useState<string | null>('nucleus')
  const [webglUnavailable, setWebglUnavailable] = useState(false)

  const specimen = SPECIMENS[specimenId]
  const handle3dUnavailable = useCallback(() => setWebglUnavailable(true), [])

  const selectSpecimen = useCallback((id: SpecimenId) => {
    setSpecimenId(id)
    setStain(SPECIMENS[id].recommendedStain)
    setSelectedKey(null)
  }, [])

  const cycleSpecimen = useCallback(() => {
    setSpecimenId((current) => {
      const next = nextOf(SPECIMEN_IDS, current)
      setStain(SPECIMENS[next].recommendedStain)
      setSelectedKey(null)
      return next
    })
  }, [])

  const focusStep = useCallback(() => {
    setFocus((value) => (value >= 100 ? 100 : Math.min(100, value + 10)))
  }, [])

  const selectedStructure = useMemo(
    () => specimen.structures.find((structure) => structure.key === selectedKey) ?? null,
    [specimen, selectedKey],
  )

  const stainIsRecommended = stain === specimen.recommendedStain

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div
        className="pointer-events-none fixed inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(1100px 520px at 12% -8%, rgba(34,211,238,0.16), transparent 60%), radial-gradient(900px 480px at 95% 10%, rgba(74,222,128,0.12), transparent 62%)',
        }}
      />

      <header className="relative border-b border-slate-800/80 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => navigate('/subjects')}
            className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-cyan-200 transition hover:border-cyan-400/60 hover:bg-slate-900"
          >
            <span aria-hidden>←</span> {t('microscope.backHub')}
          </button>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-300">
              {t('microscope.kicker')}
            </p>
            <p className="truncate text-sm font-bold text-white">{t('microscope.title')}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/subjects')}
              className="hidden rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white sm:inline-flex"
            >
              {t('microscope.backSubjects')}
            </button>
            <LanguageSwitcher variant="slate" />
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{t('microscope.title')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">{t('microscope.subtitle')}</p>
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-12">
          {/* ------------------------------------------------ microscope */}
          <section className="lg:col-span-6 xl:col-span-5">
            {webglUnavailable ? (
              <div className="flex h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 p-6 text-center sm:h-[420px]">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-cyan-400/10 text-2xl" aria-hidden>
                  🔬
                </span>
                <h2 className="mt-4 text-lg font-bold text-white">{t('microscope.fallbackTitle')}</h2>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
                  {t('microscope.fallbackBody')}
                </p>
              </div>
            ) : (
              <MicroscopeBoundary onError={handle3dUnavailable}>
                <Suspense
                  fallback={
                    <div className="grid h-[430px] place-items-center rounded-2xl border border-slate-800 bg-slate-950 text-sm text-slate-400 sm:h-[540px]">
                      {t('common.loading')}
                    </div>
                  }
                >
                  <Microscope3D
                    specimenId={specimenId}
                    objective={objective}
                    focus={focus}
                    lightOn={lightOn}
                    stain={stain}
                    onSelectObjective={setObjective}
                    onToggleLight={() => setLightOn((value) => !value)}
                    onFocusStep={focusStep}
                    onNextSpecimen={cycleSpecimen}
                    onUnavailable={handle3dUnavailable}
                  />
                </Suspense>
              </MicroscopeBoundary>
            )}

            {/* instrument controls */}
            <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                  {t('microscope.controlsTitle')}
                </h2>
                <button
                  type="button"
                  onClick={() => setLightOn((value) => !value)}
                  aria-pressed={lightOn}
                  className={[
                    'min-h-10 rounded-xl border px-4 text-sm font-semibold transition',
                    lightOn
                      ? 'border-amber-400/50 bg-amber-400/15 text-amber-200 hover:bg-amber-400/20'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500',
                  ].join(' ')}
                >
                  {t('microscope.lamp')}: {lightOn ? t('microscope.lightOn') : t('microscope.lightOff')}
                </button>
              </div>

              <div className="mt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <label htmlFor="microscope-focus" className="font-semibold text-slate-200">
                    {t('microscope.focus')}
                  </label>
                  <div className="flex items-center gap-2">
                    <span
                      className={[
                        'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em]',
                        focus >= 96
                          ? 'bg-emerald-400/15 text-emerald-300'
                          : focus >= 65
                            ? 'bg-amber-400/15 text-amber-300'
                            : 'bg-rose-400/15 text-rose-300',
                      ].join(' ')}
                    >
                      {t(
                        `microscope.focusStatus.${focus >= 96 ? 'sharp' : focus >= 65 ? 'soft' : 'blurry'}`,
                      )}
                    </span>
                    <span className="w-12 text-right text-xs tabular-nums text-slate-400">
                      {t('microscope.focusValue', { value: focus })}
                    </span>
                  </div>
                </div>
                <input
                  id="microscope-focus"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={focus}
                  onChange={(event) => setFocus(Number(event.target.value))}
                  className="mt-3 h-2 w-full accent-cyan-400"
                  aria-label={t('microscope.focus')}
                />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFocus(100)}
                    className="min-h-10 rounded-xl bg-cyan-500 px-4 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
                  >
                    {t('microscope.sharpen')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFocus(35)}
                    className="min-h-10 rounded-xl border border-slate-700 px-4 text-sm font-semibold text-slate-300 transition hover:border-slate-500"
                  >
                    {t('microscope.defocus')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLabels((value) => !value)}
                    aria-pressed={showLabels}
                    className={[
                      'ml-auto min-h-10 rounded-xl border px-4 text-sm font-semibold transition',
                      showLabels
                        ? 'border-emerald-400/50 bg-emerald-400/10 text-emerald-200'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500',
                    ].join(' ')}
                  >
                    {t('microscope.showLabels')}
                  </button>
                </div>
              </div>

              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                  {t('microscope.stain')}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {STAINS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setStain(id)}
                      aria-pressed={stain === id}
                      className={[
                        'min-h-10 rounded-xl border px-3 text-xs font-semibold transition',
                        stain === id
                          ? 'border-cyan-400 bg-cyan-400/15 text-cyan-100'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500',
                      ].join(' ')}
                    >
                      {t(`microscope.stainNames.${id}`)}
                    </button>
                  ))}
                </div>
                {!stainIsRecommended ? (
                  <p className="mt-2 text-xs leading-relaxed text-amber-300/90">
                    {t('microscope.stainRecommended', {
                      stain: t(`microscope.stainNames.${specimen.recommendedStain}`),
                    })}
                  </p>
                ) : null}
              </div>
            </div>
          </section>

          {/* ---------------------------------------------- specimen view */}
          <section className="lg:col-span-6 xl:col-span-7">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                    {t('microscope.fieldOfView')}
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold text-white">
                    {t(`microscope.specimens.${specimenId}.name`)}
                  </h2>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    {t('microscope.magnification')}
                  </span>
                  <span className="text-sm font-bold tabular-nums text-cyan-200">{objective}</span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {OBJECTIVES.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setObjective(id)}
                    aria-pressed={objective === id}
                    className={[
                      'inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition',
                      objective === id
                        ? 'border-cyan-400 bg-cyan-400/15 text-white'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500',
                    ].join(' ')}
                  >
                    <span className={`h-2.5 w-2.5 rounded-full ${OBJECTIVE_SWATCH[id]}`} aria-hidden />
                    {t('microscope.objectiveValue', { value: id })}
                  </button>
                ))}
              </div>

              <div className="mx-auto mt-4 max-w-[620px]">
                <SpecimenField
                  specimenId={specimenId}
                  objective={objective}
                  focus={focus}
                  lightOn={lightOn}
                  stain={stain}
                  showLabels={showLabels}
                  selectedKey={selectedKey}
                  onSelect={setSelectedKey}
                />
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-400">{t(specimen.descriptionKey)}</p>

              {/* specimen picker */}
              <div className="mt-5">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                  {t('microscope.specimen')}
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {SPECIMEN_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => selectSpecimen(id)}
                      aria-pressed={specimenId === id}
                      className={[
                        'flex min-h-12 flex-col items-start rounded-xl border px-3 py-2 text-left transition',
                        specimenId === id
                          ? 'border-emerald-400/70 bg-emerald-400/10'
                          : 'border-slate-800 bg-slate-950/60 hover:border-slate-600',
                      ].join(' ')}
                    >
                      <span className="text-sm font-semibold text-white">
                        {t(`microscope.specimens.${id}.name`)}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {t(`microscope.specimens.${id}.subtitle`)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* structure detail */}
              <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                  {t('microscope.structureInfo')}
                </p>
                {selectedStructure ? (
                  <>
                    <h3 className="mt-1 text-base font-bold text-cyan-200">
                      {t(`microscope.structureNames.${selectedStructure.key}`)}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-300">
                      {t(`microscope.structureNotes.${selectedStructure.key}`)}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-sm leading-relaxed text-slate-400">
                    {t('microscope.structureHint')}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {specimen.structures.map((structure) => {
                    const selected = selectedKey === structure.key
                    return (
                      <button
                        key={structure.key}
                        type="button"
                        onClick={() => setSelectedKey(structure.key)}
                        aria-pressed={selected}
                        className={[
                          'min-h-9 rounded-full border px-3 text-xs font-semibold transition',
                          selected
                            ? 'border-amber-300 bg-amber-400 text-slate-950'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-300/70 hover:text-amber-200',
                        ].join(' ')}
                      >
                        {t(`microscope.structureNames.${structure.key}`)}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
