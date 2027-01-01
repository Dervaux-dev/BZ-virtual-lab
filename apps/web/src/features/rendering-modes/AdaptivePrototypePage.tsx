import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CIRCUIT_LIMITS,
  DEFAULT_CIRCUIT_STATE,
  solveCircuit,
  type CircuitModelState,
  type CircuitPreset,
} from '@bz/core'
import { useRenderMode, type QualityMode } from '../../store/renderMode'
import { dbGet, dbPut, type ExperimentProgressRecord } from '../../services/localDb'
import { Circuit2DRenderer } from './Circuit2DRenderer'
import { Circuit3DRenderer } from './Circuit3DRenderer'
import { QUALITY_PROFILES, type CircuitAction } from './types'

const EXPERIMENT_ID = 'adaptive-ohms-law-prototype'

interface RecordedTrial {
  id: number
  mode: QualityMode
  preset: CircuitPreset
  voltage: number
  resistance: number
  currentA: number
  voltmeterV: number
}

export function AdaptivePrototypePage() {
  const mode = useRenderMode((state) => state.mode)
  const capabilities = useRenderMode((state) => state.capabilities)
  const setMode = useRenderMode((state) => state.setMode)
  const downgrade = useRenderMode((state) => state.downgrade)

  const [model, setModel] = useState<CircuitModelState>(DEFAULT_CIRCUIT_STATE)
  const [fps, setFps] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [trials, setTrials] = useState<RecordedTrial[]>([])
  const [savedCount, setSavedCount] = useState<number>(0)

  // Shared @bz/core physics engine output — IDENTICAL across Full 3D, Lite 3D, and 2D!
  const solution = useMemo(() => solveCircuit(model), [model])
  const profile = QUALITY_PROFILES[mode]

  // Hydrate persisted progress count from IndexedDB on mount.
  useEffect(() => {
    let active = true
    void dbGet<ExperimentProgressRecord>('experimentProgress', EXPERIMENT_ID).then((record) => {
      if (active && record) setSavedCount(record.attempts)
    })
    return () => {
      active = false
    }
  }, [])

  const handleAction = useCallback((action: CircuitAction) => {
    setModel((prev) =>
      action.type === 'TOGGLE_SWITCH'
        ? { ...prev, switchClosed: !prev.switchClosed }
        : { ...prev, supplyOn: !prev.supplyOn },
    )
  }, [])

  const handleContextLost = useCallback(
    (reason: string) => {
      const next = downgrade()
      setNotice(`${reason} (Now using ${QUALITY_PROFILES[next].label})`)
    },
    [downgrade],
  )

  const recordTrial = useCallback(() => {
    const nextCount = savedCount + 1
    const entry: RecordedTrial = {
      id: nextCount,
      mode,
      preset: model.preset,
      voltage: model.voltage,
      resistance: model.resistance,
      currentA: solution.supplyCurrentA,
      voltmeterV: Math.abs(solution.voltmeter.voltageV),
    }
    setTrials((prev) => [entry, ...prev].slice(0, 8))
    setSavedCount(nextCount)
    void dbPut<ExperimentProgressRecord>('experimentProgress', {
      experimentId: EXPERIMENT_ID,
      level: 1,
      currentStage: 'perform',
      stars: nextCount >= 3 ? 2 : 1,
      safetyScore: solution.status === 'short' ? 80 : 100,
      bestScore: Math.min(100, nextCount * 25),
      attempts: nextCount,
      completedAt: nextCount >= 3 ? new Date().toISOString() : null,
      clientUpdatedAt: new Date().toISOString(),
      revision: nextCount,
    })
  }, [savedCount, mode, model, solution])

  return (
    <div className="min-h-screen bg-[#071529] text-slate-100">
      <header className="border-b border-slate-800 bg-[#0a1c36] px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/subjects"
              className="min-h-[40px] rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              ← Subjects
            </Link>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-400">
                Milestone 3 · Adaptive Renderer Prototype
              </p>
              <h1 className="text-base font-bold sm:text-lg">
                Ohm&apos;s Law Circuit — 1 Engine, 3 Modes
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {profile.usesWebgl && fps !== null && (
              <span className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold tabular-nums text-emerald-300">
                {fps} FPS
              </span>
            )}
            {(['full3d', 'lite3d', '2d'] as QualityMode[])
              .filter((m) => capabilities.supportedModes.includes(m))
              .map((candidate) => (
                <button
                  key={candidate}
                  type="button"
                  aria-pressed={mode === candidate}
                  onClick={() => {
                    setNotice(null)
                    setMode(candidate)
                  }}
                  className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    mode === candidate
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {QUALITY_PROFILES[candidate].label}
                </button>
              ))}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-5 px-4 py-5 lg:grid-cols-[1.6fr_1fr] sm:px-6">
        <div className="flex flex-col gap-4">
          {notice && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
              {notice}
            </div>
          )}

          {profile.usesWebgl ? (
            <Circuit3DRenderer
              profile={profile}
              model={model}
              solution={solution}
              onAction={handleAction}
              onFpsSample={setFps}
              onContextLost={handleContextLost}
            />
          ) : (
            <Circuit2DRenderer
              profile={profile}
              model={model}
              solution={solution}
              onAction={handleAction}
            />
          )}

          {/* Recorded measurements table proving identical math across modes */}
          <section className="rounded-2xl border border-slate-800 bg-[#0b1b33] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">
                Recorded Readings (Saved Offline to IndexedDB · {savedCount} total)
              </h2>
              <button
                type="button"
                onClick={recordTrial}
                className="min-h-[40px] rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                + Record Reading
              </button>
            </div>
            {trials.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">
                Record a reading, switch rendering modes (Full 3D → Lite 3D → 2D), and record again to confirm identical V, I, and R results.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="py-1.5 pr-3">Trial</th>
                      <th className="py-1.5 pr-3">Mode</th>
                      <th className="py-1.5 pr-3">Layout</th>
                      <th className="py-1.5 pr-3">V</th>
                      <th className="py-1.5 pr-3">R1</th>
                      <th className="py-1.5 pr-3">I (Ammeter)</th>
                      <th className="py-1.5">V (Voltmeter)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trials.map((t) => (
                      <tr key={t.id} className="border-b border-slate-800/60">
                        <td className="py-1.5 pr-3 font-semibold">#{t.id}</td>
                        <td className="py-1.5 pr-3">{QUALITY_PROFILES[t.mode].label}</td>
                        <td className="py-1.5 pr-3 capitalize">{t.preset}</td>
                        <td className="py-1.5 pr-3">{t.voltage.toFixed(1)} V</td>
                        <td className="py-1.5 pr-3">{t.resistance} Ω</td>
                        <td className="py-1.5 pr-3 text-cyan-300">{t.currentA.toFixed(3)} A</td>
                        <td className="py-1.5 text-violet-300">{t.voltmeterV.toFixed(2)} V</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Shared Controls & Live Scientific Readout */}
        <aside className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-800 bg-[#0b1b33] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">Current (I)</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">
                {solution.supplyCurrentA.toFixed(3)} A
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0b1b33] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300">Voltmeter</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">
                {Math.abs(solution.voltmeter.voltageV).toFixed(2)} V
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0b1b33] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">R_eq</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {solution.equivalentResistance !== null ? `${solution.equivalentResistance.toFixed(1)} Ω` : '∞ (open)'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0b1b33] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">Bulb Power</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {solution.bulb.powerW.toFixed(2)} W
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0b1b33] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Circuit Controls</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                  solution.status === 'running'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : solution.status === 'short'
                      ? 'bg-red-500/20 text-red-300'
                      : 'bg-slate-700 text-slate-300'
                }`}
              >
                {solution.status}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['series', 'parallel'] as CircuitPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setModel((prev) => ({ ...prev, preset }))}
                  className={`min-h-[44px] rounded-xl border text-xs font-bold capitalize transition ${
                    model.preset === preset
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <label className="block">
              <div className="flex justify-between text-xs font-semibold">
                <span>Battery Voltage (V)</span>
                <span className="tabular-nums text-cyan-300">{model.voltage.toFixed(1)} V</span>
              </div>
              <input
                type="range"
                min={CIRCUIT_LIMITS.voltage.min}
                max={CIRCUIT_LIMITS.voltage.max}
                step={CIRCUIT_LIMITS.voltage.step}
                value={model.voltage}
                onChange={(e) => setModel((prev) => ({ ...prev, voltage: Number(e.target.value) }))}
                className="mt-2 h-2 w-full accent-cyan-400"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs font-semibold">
                <span>Resistor R1 (Ω)</span>
                <span className="tabular-nums text-amber-300">{model.resistance} Ω</span>
              </div>
              <input
                type="range"
                min={CIRCUIT_LIMITS.resistance.min}
                max={CIRCUIT_LIMITS.resistance.max}
                step={CIRCUIT_LIMITS.resistance.step}
                value={model.resistance}
                onChange={(e) => setModel((prev) => ({ ...prev, resistance: Number(e.target.value) }))}
                className="mt-2 h-2 w-full accent-amber-400"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleAction({ type: 'TOGGLE_SWITCH' })}
                className={`min-h-[48px] rounded-xl border text-xs font-bold ${
                  model.switchClosed
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                    : 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                }`}
              >
                Switch: {model.switchClosed ? 'CLOSED' : 'OPEN'}
              </button>
              <button
                type="button"
                onClick={() => handleAction({ type: 'TOGGLE_SUPPLY' })}
                className={`min-h-[48px] rounded-xl border text-xs font-bold ${
                  model.supplyOn
                    ? 'border-sky-500/60 bg-sky-500/15 text-sky-200'
                    : 'border-slate-600 bg-slate-800 text-slate-300'
                }`}
              >
                Power: {model.supplyOn ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        </aside>
      </main>
    </div>
  )
}
