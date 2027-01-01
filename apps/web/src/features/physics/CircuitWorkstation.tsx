import { Component, lazy, Suspense, useCallback, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import {
  CIRCUIT_LIMITS,
  DEFAULT_CIRCUIT_STATE,
  solveCircuit,
  type CircuitModelState,
  type CircuitPreset,
  type CircuitStatus,
} from '@bz/core'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'

const Circuit3D = lazy(() =>
  import('./Circuit3D').then((module) => ({ default: module.Circuit3D })),
)

interface BoundaryProps {
  children: ReactNode
  onError(): void
}

class CircuitBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    this.props.onError()
    console.warn('3D circuit bench failed, falling back to 2D controls', info.componentStack ?? '', error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

interface RangeControlProps {
  id: string
  label: string
  value: number
  min: number
  max: number
  step: number
  display: string
  accent: string
  onChange(value: number): void
}

function RangeControl({ id, label, value, min, max, step, display, accent, onChange }: RangeControlProps) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold text-slate-200">
          {label}
        </label>
        <span className={`rounded-lg bg-slate-900 px-2.5 py-1 text-sm font-bold tabular-nums ${accent}`}>
          {display}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-3 h-2 w-full accent-cyan-400"
        aria-label={label}
      />
      <div className="mt-1 flex justify-between text-[10px] font-medium tabular-nums text-slate-500">
        <span>
          {min} {display.replace(/^[-0-9.,\s]+/, '')}
        </span>
        <span>
          {max} {display.replace(/^[-0-9.,\s]+/, '')}
        </span>
      </div>
    </div>
  )
}

const STATUS_STYLE: Record<CircuitStatus, string> = {
  running: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200',
  open: 'border-amber-400/40 bg-amber-400/10 text-amber-200',
  short: 'border-rose-400/50 bg-rose-400/10 text-rose-200',
  off: 'border-slate-600 bg-slate-900/80 text-slate-300',
}

function formatCurrent(amps: number): string {
  const safe = Math.abs(amps) < 1e-7 ? 0 : amps
  if (Math.abs(safe) < 1) return `${(safe * 1000).toFixed(2)} mA`
  return `${safe.toFixed(3)} A`
}

function formatPower(watts: number): string {
  const safe = Math.abs(watts) < 1e-9 ? 0 : watts
  if (Math.abs(safe) < 1) return `${(safe * 1000).toFixed(1)} mW`
  return `${safe.toFixed(3)} W`
}

function formatResistance(ohms: number | null): string {
  if (ohms === null) return '—'
  if (ohms >= 1000) return `${(ohms / 1000).toFixed(2)} kΩ`
  return `${ohms.toFixed(2)} Ω`
}

export function CircuitWorkstation() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [state, setState] = useState<CircuitModelState>(DEFAULT_CIRCUIT_STATE)
  const [webglUnavailable, setWebglUnavailable] = useState(false)

  const solution = useMemo(() => solveCircuit(state), [state])
  const handle3dUnavailable = useCallback(() => setWebglUnavailable(true), [])

  const update = useCallback(<K extends keyof CircuitModelState>(key: K, value: CircuitModelState[K]) => {
    setState((previous) => ({ ...previous, [key]: value }))
  }, [])

  const selectPreset = (preset: CircuitPreset): void => update('preset', preset)
  const toggleSwitch = useCallback(() => setState((previous) => ({ ...previous, switchClosed: !previous.switchClosed })), [])
  const toggleSupply = useCallback(() => setState((previous) => ({ ...previous, supplyOn: !previous.supplyOn })), [])

  const reading = solution.status === 'running'
  const bulb = solution.bulb
  const resistor = solution.resistor
  const brightnessPercent = Math.round(solution.bulbBrightness * 100)
  const logEntries = solution.run.log.slice(-4)

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div
        className="pointer-events-none fixed inset-0 opacity-80"
        style={{
          background:
            'radial-gradient(1000px 520px at 10% -10%, rgba(56,189,248,0.16), transparent 60%), radial-gradient(900px 480px at 95% 5%, rgba(251,191,36,0.12), transparent 62%)',
        }}
      />

      <header className="relative border-b border-slate-800/80 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => navigate('/subjects')}
            className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-cyan-200 transition hover:border-cyan-400/60 hover:bg-slate-900"
          >
            <span aria-hidden>←</span> {t('physics.backHub')}
          </button>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-300">
              {t('physics.kicker')}
            </p>
            <p className="truncate text-sm font-bold text-white">{t('physics.title')}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/subjects')}
              className="hidden rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white sm:inline-flex"
            >
              {t('physics.backSubjects')}
            </button>
            <LanguageSwitcher variant="slate" />
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{t('physics.title')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">{t('physics.subtitle')}</p>
        </div>

        <div className="mt-7 grid gap-6 xl:grid-cols-12">
          {/* ------------------------------------------------ 3D workbench */}
          <section className="xl:col-span-7">
            {webglUnavailable ? (
              <div className="flex h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 p-6 text-center sm:h-[420px]">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-amber-400/10 text-2xl" aria-hidden>
                  ⚡
                </span>
                <h2 className="mt-4 text-lg font-bold text-white">{t('physics.fallbackTitle')}</h2>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">{t('physics.fallbackBody')}</p>
              </div>
            ) : (
              <CircuitBoundary onError={handle3dUnavailable}>
                <Suspense
                  fallback={
                    <div className="grid h-[380px] place-items-center rounded-2xl border border-slate-800 bg-slate-950 text-sm text-slate-400 sm:h-[500px]">
                      {t('common.loading')}
                    </div>
                  }
                >
                  <Circuit3D
                    state={state}
                    solution={solution}
                    onToggleSwitch={toggleSwitch}
                    onToggleSupply={toggleSupply}
                    onUnavailable={handle3dUnavailable}
                  />
                </Suspense>
              </CircuitBoundary>
            )}

            {/* status + quick physical controls */}
            <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`inline-flex min-h-10 items-center rounded-xl border px-3 text-sm font-semibold ${STATUS_STYLE[solution.status]}`}
                >
                  {t(`physics.status.${solution.status}`)}
                </span>
                <div className="ml-auto flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={toggleSwitch}
                    aria-pressed={state.switchClosed}
                    className={[
                      'min-h-11 rounded-xl border px-4 text-sm font-semibold transition',
                      state.switchClosed
                        ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-100 hover:bg-emerald-400/20'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500',
                    ].join(' ')}
                  >
                    {t('physics.switch')}: {state.switchClosed ? t('physics.switchClosed') : t('physics.switchOpen')}
                  </button>
                  <button
                    type="button"
                    onClick={toggleSupply}
                    aria-pressed={state.supplyOn}
                    className={[
                      'min-h-11 rounded-xl border px-4 text-sm font-semibold transition',
                      state.supplyOn
                        ? 'border-amber-400/60 bg-amber-400/15 text-amber-100 hover:bg-amber-400/20'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500',
                    ].join(' ')}
                  >
                    {t('physics.supply')}: {state.supplyOn ? t('physics.supplyOn') : t('physics.supplyOff')}
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-slate-200">{t('physics.bulbBrightness')}</span>
                  <span className="font-bold tabular-nums text-amber-200">{brightnessPercent}%</span>
                </div>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={[
                      'h-full rounded-full transition-[width] duration-300',
                      solution.bulbOverloaded
                        ? 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500'
                        : 'bg-gradient-to-r from-amber-500 to-yellow-300',
                    ].join(' ')}
                    style={{ width: `${brightnessPercent}%` }}
                  />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {!reading
                    ? t('physics.noCurrent')
                    : solution.bulbOverloaded
                      ? t('physics.bulbOverload')
                      : t('physics.bulbNormal')}
                </p>
              </div>

              <p className="mt-4 border-t border-slate-800 pt-3 text-[11px] leading-relaxed text-slate-500">
                {t('physics.modelNote')}
              </p>
            </div>
          </section>

          {/* ------------------------------------------ controls & readings */}
          <section className="space-y-6 xl:col-span-5">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                {t('physics.circuitType')}
              </h2>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(['series', 'parallel'] as CircuitPreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => selectPreset(preset)}
                    aria-pressed={state.preset === preset}
                    className={[
                      'min-h-11 rounded-xl border px-4 text-sm font-semibold transition',
                      state.preset === preset
                        ? 'border-cyan-400 bg-cyan-400/15 text-white'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500',
                    ].join(' ')}
                  >
                    {t(`physics.presets.${preset}`)}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                {t(`physics.presetHint.${state.preset}`)}
              </p>

              <h2 className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                {t('physics.controlsTitle')}
              </h2>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <RangeControl
                  id="circuit-voltage"
                  label={t('physics.voltage')}
                  value={state.voltage}
                  min={CIRCUIT_LIMITS.voltage.min}
                  max={CIRCUIT_LIMITS.voltage.max}
                  step={CIRCUIT_LIMITS.voltage.step}
                  display={`${state.voltage.toFixed(1)} V`}
                  accent="text-amber-200"
                  onChange={(value) => update('voltage', value)}
                />
                <RangeControl
                  id="circuit-resistance"
                  label={t('physics.resistance')}
                  value={state.resistance}
                  min={CIRCUIT_LIMITS.resistance.min}
                  max={CIRCUIT_LIMITS.resistance.max}
                  step={CIRCUIT_LIMITS.resistance.step}
                  display={`${state.resistance} Ω`}
                  accent="text-rose-200"
                  onChange={(value) => update('resistance', value)}
                />
                <RangeControl
                  id="circuit-bulb-resistance"
                  label={t('physics.bulbResistance')}
                  value={state.bulbResistance}
                  min={CIRCUIT_LIMITS.bulbResistance.min}
                  max={CIRCUIT_LIMITS.bulbResistance.max}
                  step={CIRCUIT_LIMITS.bulbResistance.step}
                  display={`${state.bulbResistance} Ω`}
                  accent="text-yellow-200"
                  onChange={(value) => update('bulbResistance', value)}
                />
                <RangeControl
                  id="circuit-bulb-wattage"
                  label={t('physics.bulbWattage')}
                  value={state.bulbWattage}
                  min={CIRCUIT_LIMITS.bulbWattage.min}
                  max={CIRCUIT_LIMITS.bulbWattage.max}
                  step={CIRCUIT_LIMITS.bulbWattage.step}
                  display={`${state.bulbWattage.toFixed(1)} W`}
                  accent="text-cyan-200"
                  onChange={(value) => update('bulbWattage', value)}
                />
              </div>
            </div>

            {/* live readings */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                {t('physics.readingsTitle')}
              </h2>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-cyan-400/30 bg-slate-950 p-4 shadow-[inset_0_0_24px_rgba(34,211,238,0.08)]">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300">
                    {t('physics.ammeter')}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-100">
                    {formatCurrent(solution.ammeter.currentA)}
                  </p>
                </div>
                <div className="rounded-2xl border border-amber-400/30 bg-slate-950 p-4 shadow-[inset_0_0_24px_rgba(251,191,36,0.08)]">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">
                    {t('physics.voltmeter')}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-100">
                    {(Math.abs(solution.voltmeter.voltageV) < 0.005 ? 0 : solution.voltmeter.voltageV).toFixed(2)} V
                  </p>
                </div>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-rose-300">
                    {t('physics.resistor')}
                  </h3>
                  <dl className="mt-2 space-y-1.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">{t('physics.current')}</dt>
                      <dd className="font-semibold tabular-nums text-slate-100">
                        {reading ? formatCurrent(Math.abs(resistor.currentA)) : '0.00 mA'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">{t('physics.voltageDrop')}</dt>
                      <dd className="font-semibold tabular-nums text-slate-100">
                        {reading ? Math.abs(resistor.voltageV).toFixed(2) : '0.00'} V
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">{t('physics.power')}</dt>
                      <dd className="font-semibold tabular-nums text-slate-100">
                        {reading ? formatPower(Math.abs(resistor.powerW)) : '0.0 mW'}
                      </dd>
                    </div>
                  </dl>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-yellow-300">
                    {t('physics.bulb')}
                  </h3>
                  <dl className="mt-2 space-y-1.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">{t('physics.current')}</dt>
                      <dd className="font-semibold tabular-nums text-slate-100">
                        {reading ? formatCurrent(Math.abs(bulb.currentA)) : '0.00 mA'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">{t('physics.voltageDrop')}</dt>
                      <dd className="font-semibold tabular-nums text-slate-100">
                        {reading ? Math.abs(bulb.voltageV).toFixed(2) : '0.00'} V
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">{t('physics.power')}</dt>
                      <dd className="font-semibold tabular-nums text-slate-100">
                        {reading ? formatPower(Math.abs(bulb.powerW)) : '0.0 mW'}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5 text-xs">
                <span className="text-slate-400">
                  {t('physics.equivalent')}:{' '}
                  <strong className="tabular-nums text-slate-100">
                    {reading ? formatResistance(solution.equivalentResistance) : '—'}
                  </strong>
                </span>
                <span className="text-slate-400">
                  {t('physics.supplyCurrent')}:{' '}
                  <strong className="tabular-nums text-slate-100">
                    {reading ? formatCurrent(solution.supplyCurrentA) : '0.00 mA'}
                  </strong>
                </span>
              </div>
            </div>

            {/* physics engine log */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                {t('physics.logTitle')}
              </h2>
              <ul className="mt-2 space-y-1.5">
                {logEntries.map((entry, index) => (
                  <li
                    key={`${entry.at}-${index}`}
                    className={[
                      'rounded-lg border px-3 py-2 text-xs leading-relaxed',
                      entry.level === 'warn'
                        ? 'border-amber-400/30 bg-amber-400/5 text-amber-200'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300',
                    ].join(' ')}
                  >
                    {entry.message}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
