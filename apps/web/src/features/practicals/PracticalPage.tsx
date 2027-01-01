import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  advanceDistillation,
  changeReceivingFlask,
  createDistillation,
  currentFractionNumber,
  findPractical,
  practicalContent,
  practicals,
  receiverAPercent,
  receiverTotalMl,
  remainingTotalMl,
  resetDistillation,
  type DistillationState,
} from '@bz/core'
import { latestScore, recordScore, type PracticalScore } from '../../lib/practicalResults'
import { ASSEMBLY, pieceErrorKey, type Piece } from './assembly'
import { DistillationBench } from './DistillationBench'
import { DistillationChart } from './DistillationChart'
import { Quiz } from './Quiz'

// Babylon.js is heavy; the 2D diagram stays available as an instant fallback.
const Distillation3D = lazy(() =>
  import('./Distillation3D').then((module) => ({ default: module.Distillation3D })),
)

type StepId = 'overview' | 'predict' | 'lab' | 'explain' | 'assess'
const STEP_IDS: StepId[] = ['overview', 'predict', 'lab', 'explain', 'assess']

interface Message {
  tone: 'info' | 'error'
  text: string
}

interface BenchBoundaryProps {
  children: ReactNode
  onError(): void
}

class BenchBoundary extends Component<BenchBoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError()
    if (info.componentStack) console.warn('3D practical view failed, using 2D diagram', info.componentStack)
    console.warn(error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

export function PracticalPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const practical = useMemo(() => findPractical(practicals, id ?? ''), [id])
  const content = practical ? practicalContent(practical, i18n.language) : null

  const [step, setStep] = useState<StepId>('overview')
  const [prediction, setPrediction] = useState<number | null>(null)
  const [assembled, setAssembled] = useState<Set<Piece>>(new Set())
  const [message, setMessage] = useState<Message | null>(null)
  const [state, setState] = useState<DistillationState>(() => createDistillation())
  const [preScore, setPreScore] = useState<PracticalScore | null>(null)
  const [postScore, setPostScore] = useState<PracticalScore | null>(null)
  const [view, setView] = useState<'3d' | '2d'>('3d')
  const [webglUnavailable, setWebglUnavailable] = useState(false)

  useEffect(() => {
    if (!practical) return
    setPreScore(latestScore(practical.id, 'pre'))
    setPostScore(latestScore(practical.id, 'post'))
  }, [practical])

  const handle3dUnavailable = useCallback(() => {
    setWebglUnavailable(true)
    setView('2d')
  }, [])

  const ready = assembled.size === ASSEMBLY.length
  const running = state.running

  useEffect(() => {
    if (!running || !ready) return
    const timer = window.setInterval(() => {
      setState((current) => advanceDistillation(current, 0.6))
    }, 600)
    return () => window.clearInterval(timer)
  }, [running, ready])

  const addPiece = useCallback(
    (piece: Piece) => {
      if (assembled.has(piece)) {
        setMessage({ tone: 'info', text: t('practical.errors.inPlace') })
        return
      }
      const next = ASSEMBLY[assembled.size]
      if (piece !== next) {
        setMessage({
          tone: 'error',
          text: t(`practical.errors.${pieceErrorKey(piece)}`, {
            name: next ? t(`practical.equipmentNames.${next}`) : '',
          }),
        })
        return
      }
      setAssembled((current) => new Set(current).add(piece))
      setMessage(null)
    },
    [assembled, t],
  )

  const handleHeat = useCallback(
    (value: number) => {
      if (!ready) {
        setMessage({ tone: 'error', text: t('practical.errors.bottomUp', { name: t('practical.equipmentNames.receiver') }) })
        return
      }
      setState((current) => ({ ...current, heat: value }))
    },
    [ready, t],
  )

  const handleStart = useCallback(() => {
    if (!ready) return
    setState((current) => ({ ...current, running: true, heat: Math.max(current.heat, 6) }))
  }, [ready])

  const handlePause = useCallback(() => {
    setState((current) => ({ ...current, running: false }))
  }, [])

  const handleReset = useCallback(() => {
    setState(resetDistillation())
    setMessage(null)
  }, [])

  const handleChangeFlask = useCallback(() => {
    setState((current) => changeReceivingFlask(current))
  }, [])

  const saveScore = useCallback(
    (phase: 'pre' | 'post', score: number, total: number) => {
      if (!practical) return
      recordScore({ practicalId: practical.id, phase, score, total })
      const saved = { practicalId: practical.id, phase, score, total, at: new Date().toISOString() }
      if (phase === 'pre') setPreScore(saved)
      else setPostScore(saved)
    },
    [practical],
  )

  if (!practical || !content) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <p className="text-sm text-slate-600">{t('practical.notFound')}</p>
        <Link to="/subjects" className="mt-4 inline-block text-sm font-semibold text-blue-700 hover:underline">
          {t('practical.back')}
        </Link>
      </div>
    )
  }

  const stepIndex = STEP_IDS.indexOf(step)
  const nextStep = STEP_IDS[stepIndex + 1]
  const previousStep = STEP_IDS[stepIndex - 1]
  const collected = receiverTotalMl(state)

  return (
    <div className="min-h-dvh bg-slate-50 pb-16">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
          <Link to="/subjects" className="text-sm font-semibold text-blue-700 hover:underline">
            ← {t('practical.back')}
          </Link>
          <span className="ml-auto rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
            {t('practical.level', { level: practical.level })}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {t('practical.minutes', { count: practical.minutes })}
          </span>
        </div>
        <div className="mx-auto max-w-5xl px-4 pb-4">
          <h1 className="text-2xl font-bold text-slate-900">{practical.title}</h1>
          <p className="text-sm text-slate-500">{practical.topic}</p>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 pb-3">
          {STEP_IDS.map((stepId, index) => (
            <button
              key={stepId}
              type="button"
              onClick={() => setStep(stepId)}
              className={[
                'flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold',
                step === stepId
                  ? 'bg-blue-600 text-white'
                  : index < stepIndex
                    ? 'bg-blue-50 text-blue-800'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
              ].join(' ')}
              aria-current={step === stepId ? 'step' : undefined}
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[10px]">
                {index + 1}
              </span>
              {t(`practical.steps.${stepId}`)}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {step === 'overview' ? (
          <section className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <article className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-900">{t('practical.goal')}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-700">{content.goal}</p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-900">{t('practical.materials')}</h2>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                {content.materials.map((material) => (
                  <li key={material} className="flex gap-2">
                    <span aria-hidden className="text-blue-500">•</span>
                    {material}
                  </li>
                ))}
              </ul>
            </article>
          </section>
        ) : null}

        {step === 'predict' ? (
          <section className="space-y-5">
            <article className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-900">{t('practical.predictTitle')}</h2>
              <p className="mt-2 text-sm text-slate-700">{content.prediction.prompt}</p>
              <div className="mt-3 grid gap-2">
                {content.prediction.options.map((option, index) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setPrediction(index)}
                    className={[
                      'min-h-11 rounded-lg border px-3 text-left text-sm font-medium',
                      prediction === index
                        ? 'border-blue-500 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                    ].join(' ')}
                  >
                    {option}
                  </button>
                ))}
              </div>
              {prediction !== null ? (
                <p
                  className={[
                    'mt-3 rounded-lg px-3 py-2 text-sm font-medium',
                    prediction === content.prediction.answer
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-amber-50 text-amber-800',
                  ].join(' ')}
                >
                  {prediction === content.prediction.answer
                    ? t('practical.predictCorrect')
                    : t('practical.predictWrong')}{' '}
                  {content.prediction.feedback}
                </p>
              ) : null}
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-900">{t('practical.preQuizTitle')}</h2>
              <div className="mt-3">
                <Quiz
                  questions={content.preQuestions}
                  onSubmit={(score, total) => saveScore('pre', score, total)}
                />
              </div>
              {preScore ? (
                <p className="mt-3 text-xs font-semibold text-emerald-700">
                  {t('practical.scoreSaved', { score: preScore.score, total: preScore.total })}
                </p>
              ) : null}
            </article>
          </section>
        ) : null}

        {step === 'lab' ? (
          <section className="grid gap-4 lg:grid-cols-[280px_1fr]">
            <aside className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">{t('practical.equipment')}</h2>
                <span className="text-xs font-semibold text-slate-500">
                  {t('practical.assembled', { done: assembled.size, total: ASSEMBLY.length })}
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all"
                  style={{ width: `${(assembled.size / ASSEMBLY.length) * 100}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {ready
                  ? t('practical.apparatusReady')
                  : t('practical.nextPiece', { name: t(`practical.equipmentNames.${ASSEMBLY[assembled.size]}`) })}
              </p>

              <ul className="mt-3 space-y-1.5">
                {ASSEMBLY.map((piece) => {
                  const done = assembled.has(piece)
                  return (
                    <li key={piece}>
                      <button
                        type="button"
                        onClick={() => addPiece(piece)}
                        className={[
                          'flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border px-2.5 text-left text-xs font-semibold',
                          done
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50',
                        ].join(' ')}
                      >
                        <span>{t(`practical.equipmentNames.${piece}`)}</span>
                        <span aria-hidden>{done ? '✓' : '+'}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>

              {message ? (
                <p
                  role="status"
                  className={[
                    'mt-3 rounded-lg px-3 py-2 text-xs font-medium',
                    message.tone === 'error' ? 'bg-rose-50 text-rose-800' : 'bg-slate-100 text-slate-700',
                  ].join(' ')}
                >
                  {message.text}
                </p>
              ) : null}
            </aside>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="group"
                  aria-label={t('practical.labTitle')}
                  className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => setView('3d')}
                    disabled={webglUnavailable}
                    aria-pressed={view === '3d'}
                    className={[
                      'min-h-9 rounded-md px-3 text-xs font-semibold transition',
                      view === '3d'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45',
                    ].join(' ')}
                  >
                    {t('practical.view3d')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('2d')}
                    aria-pressed={view === '2d'}
                    className={[
                      'min-h-9 rounded-md px-3 text-xs font-semibold transition',
                      view === '2d'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100',
                    ].join(' ')}
                  >
                    {t('practical.view2d')}
                  </button>
                </div>
                {webglUnavailable ? (
                  <p role="status" className="text-xs font-medium text-amber-700">
                    {t('practical.webglUnavailable')}
                  </p>
                ) : null}
              </div>

              {view === '3d' ? (
                <BenchBoundary onError={handle3dUnavailable}>
                  <Suspense
                    fallback={
                      <div className="grid h-[430px] place-items-center rounded-2xl border border-slate-800 bg-slate-950 text-sm text-slate-300 sm:h-[520px]">
                        {t('common.loading')}
                      </div>
                    }
                  >
                    <Distillation3D
                      state={state}
                      assembled={assembled}
                      onAssemble={addPiece}
                      onHeat={handleHeat}
                      onStart={handleStart}
                      onPause={handlePause}
                      onReset={handleReset}
                      onChangeFlask={handleChangeFlask}
                      onUnavailable={handle3dUnavailable}
                    />
                  </Suspense>
                </BenchBoundary>
              ) : (
                <DistillationBench
                  state={state}
                  assembled={assembled}
                  onHeat={handleHeat}
                  onStart={handleStart}
                  onPause={handlePause}
                  onReset={handleReset}
                  onChangeFlask={handleChangeFlask}
                />
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <Readout label={t('practical.initialVolume')} value={t('practical.volumeValue', { value: 100 })} />
                <Readout
                  label={t('practical.vapourTemp')}
                  value={t('practical.tempValue', { value: Math.round(state.vapourTempC) })}
                />
                <Readout label={t('practical.distillate')} value={t('practical.volumeValue', { value: collected.toFixed(1) })} />
                <Readout
                  label={t('practical.remaining')}
                  value={t('practical.volumeValue', { value: remainingTotalMl(state).toFixed(1) })}
                />
                <Readout label={t('practical.fraction')} value={String(currentFractionNumber(state))} />
                <Readout
                  label={t('practical.composition')}
                  value={t('practical.compositionValue', {
                    a: Math.round(receiverAPercent(state)),
                    b: Math.round(100 - receiverAPercent(state)),
                  })}
                />
              </div>

              <DistillationChart
                history={state.history}
                title={t('practical.chart')}
                timeLabel={t('practical.chartTime')}
                tempLabel={t('practical.chartTemp')}
              />

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-bold text-slate-900">{t('practical.fractions')}</h3>
                {state.fractions.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-500">{t('practical.noFractions')}</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-xs text-slate-700">
                    {state.fractions.map((fraction) => (
                      <li key={fraction.number}>
                        {t('practical.fractionRow', {
                          number: fraction.number,
                          volume: fraction.volumeMl.toFixed(1),
                          a: Math.round(fraction.aPercent),
                        })}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        ) : null}

        {step === 'explain' ? (
          <section className="grid gap-4 lg:grid-cols-2">
            <article className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-900">{t('practical.observation')}</h2>
              <ul className="mt-2 space-y-2 text-sm text-slate-700">
                {content.observation.map((line) => (
                  <li key={line} className="flex gap-2">
                    <span aria-hidden className="text-emerald-500">✓</span>
                    {line}
                  </li>
                ))}
              </ul>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-900">{t('practical.explanation')}</h2>
              <ul className="mt-2 space-y-2 text-sm text-slate-700">
                {content.explanation.map((line) => (
                  <li key={line} className="flex gap-2">
                    <span aria-hidden className="text-blue-500">→</span>
                    {line}
                  </li>
                ))}
              </ul>
            </article>
          </section>
        ) : null}

        {step === 'assess' ? (
          <section className="space-y-4">
            <article className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-900">{t('practical.quizTitle')}</h2>
              <div className="mt-3">
                <Quiz questions={content.questions} onSubmit={(score, total) => saveScore('post', score, total)} />
              </div>
            </article>
            {preScore && postScore ? (
              <p className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-900">
                {t('practical.gain', {
                  pre: preScore.score,
                  preTotal: preScore.total,
                  post: postScore.score,
                  postTotal: postScore.total,
                })}
              </p>
            ) : null}
          </section>
        ) : null}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => previousStep && setStep(previousStep)}
            disabled={!previousStep}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:invisible"
          >
            {t('practical.previous')}
          </button>
          <button
            type="button"
            onClick={() => nextStep && setStep(nextStep)}
            disabled={!nextStep}
            className="min-h-11 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-500 disabled:invisible"
          >
            {t('practical.next')}
          </button>
        </div>
      </main>
    </div>
  )
}

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-base font-bold tabular-nums text-slate-900">{value}</p>
    </div>
  )
}
