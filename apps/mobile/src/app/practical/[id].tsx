import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { SafeAreaView } from 'react-native-safe-area-context'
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
import { PracticalApparatus } from '../../components/PracticalApparatus'
import { PracticalQuiz } from '../../components/PracticalQuiz'
import { ASSEMBLY, pieceErrorKey, type Piece } from '../../lib/practicalAssembly'
import { latestScore, recordScore, type PracticalScore } from '../../lib/practicalResults'

type StepId = 'overview' | 'predict' | 'lab' | 'explain' | 'assess'
const STEP_IDS: StepId[] = ['overview', 'predict', 'lab', 'explain', 'assess']

export default function PracticalScreen() {
  const params = useLocalSearchParams<{ id?: string }>()
  const router = useRouter()
  const { t, i18n } = useTranslation()
  const practical = useMemo(() => findPractical(practicals, params.id ?? ''), [params.id])
  const content = practical ? practicalContent(practical, i18n.language) : null

  const [step, setStep] = useState<StepId>('overview')
  const [prediction, setPrediction] = useState<number | null>(null)
  const [assembled, setAssembled] = useState<Set<Piece>>(new Set())
  const [message, setMessage] = useState<{ tone: 'info' | 'error'; text: string } | null>(null)
  const [state, setState] = useState<DistillationState>(() => createDistillation())
  const [preScore, setPreScore] = useState<PracticalScore | null>(null)
  const [postScore, setPostScore] = useState<PracticalScore | null>(null)

  useEffect(() => {
    if (!practical) return
    let active = true
    void latestScore(practical.id, 'pre').then((score) => active && setPreScore(score))
    void latestScore(practical.id, 'post').then((score) => active && setPostScore(score))
    return () => {
      active = false
    }
  }, [practical])

  const ready = assembled.size === ASSEMBLY.length
  const running = state.running

  useEffect(() => {
    if (!running || !ready) return
    const timer = setInterval(() => setState((current) => advanceDistillation(current, 0.6)), 600)
    return () => clearInterval(timer)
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

  if (!practical || !content) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{t('practical.notFound')}</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.replace('/subjects')}>
            <Text style={styles.backButtonText}>{t('practical.back')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  const stepIndex = STEP_IDS.indexOf(step)
  const nextStep = STEP_IDS[stepIndex + 1]
  const previousStep = STEP_IDS[stepIndex - 1]

  const saveScore = (phase: 'pre' | 'post', score: number, total: number) => {
    void recordScore({ practicalId: practical.id, phase, score, total })
    const saved = { practicalId: practical.id, phase, score, total, at: new Date().toISOString() }
    if (phase === 'pre') setPreScore(saved)
    else setPostScore(saved)
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.replace('/subjects')} accessibilityRole="button">
          <Text style={styles.backButtonText}>← {t('practical.back')}</Text>
        </TouchableOpacity>
        <View style={styles.headerBadges}>
          <Text style={styles.badge}>{practical.level}</Text>
          <Text style={styles.badgeMuted}>{t('practical.minutes', { count: practical.minutes })}</Text>
        </View>
      </View>
      <View style={styles.titleBlock}>
        <Text style={styles.title}>{t(`practical.titles.${practical.id}`, { defaultValue: practical.title })}</Text>
        <Text style={styles.topic}>{practical.topic}</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stepsNav}>
        {STEP_IDS.map((stepId, index) => (
          <TouchableOpacity
            key={stepId}
            onPress={() => setStep(stepId)}
            style={[styles.stepPill, step === stepId && styles.stepPillActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: step === stepId }}
          >
            <Text style={[styles.stepPillText, step === stepId && styles.stepPillTextActive]}>
              {index + 1}. {t(`practical.steps.${stepId}`)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {step === 'overview' ? (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('practical.goal')}</Text>
              <Text style={styles.body}>{content.goal}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('practical.materials')}</Text>
              {content.materials.map((material) => (
                <Text key={material} style={styles.bullet}>
                  • {material}
                </Text>
              ))}
            </View>
          </>
        ) : null}

        {step === 'predict' ? (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('practical.predictTitle')}</Text>
              <Text style={styles.body}>{content.prediction.prompt}</Text>
              {content.prediction.options.map((option, index) => (
                <TouchableOpacity
                  key={option}
                  style={[styles.option, prediction === index && styles.optionActive]}
                  onPress={() => setPrediction(index)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: prediction === index }}
                >
                  <Text style={styles.optionText}>{option}</Text>
                </TouchableOpacity>
              ))}
              {prediction !== null ? (
                <Text
                  style={[
                    styles.feedback,
                    prediction === content.prediction.answer ? styles.feedbackGood : styles.feedbackWarn,
                  ]}
                >
                  {prediction === content.prediction.answer
                    ? t('practical.predictCorrect')
                    : t('practical.predictWrong')}{' '}
                  {content.prediction.feedback}
                </Text>
              ) : null}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('practical.preQuizTitle')}</Text>
              <PracticalQuiz
                questions={content.preQuestions}
                onSubmit={(score, total) => saveScore('pre', score, total)}
              />
              {preScore ? (
                <Text style={styles.saved}>
                  {t('practical.scoreSaved', { score: preScore.score, total: preScore.total })}
                </Text>
              ) : null}
            </View>
          </>
        ) : null}

        {step === 'lab' ? (
          <>
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{t('practical.equipment')}</Text>
                <Text style={styles.saved}>
                  {t('practical.assembled', { done: assembled.size, total: ASSEMBLY.length })}
                </Text>
              </View>
              <Text style={styles.hint}>
                {ready
                  ? t('practical.apparatusReady')
                  : t('practical.nextPiece', { name: t(`practical.equipmentNames.${ASSEMBLY[assembled.size]}`) })}
              </Text>
              <View style={styles.equipmentGrid}>
                {ASSEMBLY.map((piece) => {
                  const done = assembled.has(piece)
                  return (
                    <TouchableOpacity
                      key={piece}
                      onPress={() => addPiece(piece)}
                      style={[styles.piece, done && styles.pieceDone]}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.pieceText, done && styles.pieceTextDone]}>
                        {done ? '✓ ' : '+ '}
                        {t(`practical.equipmentNames.${piece}`)}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
              {message ? (
                <Text style={[styles.message, message.tone === 'error' ? styles.messageError : styles.messageInfo]}>
                  {message.text}
                </Text>
              ) : null}
            </View>

            <PracticalApparatus
              state={state}
              assembled={assembled}
              onHeat={(value) => {
                if (!ready) {
                  setMessage({
                    tone: 'error',
                    text: t('practical.errors.bottomUp', { name: t('practical.equipmentNames.receiver') }),
                  })
                  return
                }
                setState((current) => ({ ...current, heat: value }))
              }}
              onStart={() => {
                if (!ready) return
                setState((current) => ({ ...current, running: true, heat: Math.max(current.heat, 6) }))
              }}
              onPause={() => setState((current) => ({ ...current, running: false }))}
              onReset={() => {
                setState(resetDistillation())
                setMessage(null)
              }}
              onChangeFlask={() => setState((current) => changeReceivingFlask(current))}
            />

            <View style={styles.readoutGrid}>
              <Readout label={t('practical.initialVolume')} value={t('practical.volumeValue', { value: 100 })} />
              <Readout
                label={t('practical.vapourTemp')}
                value={t('practical.tempValue', { value: Math.round(state.vapourTempC) })}
              />
              <Readout
                label={t('practical.distillate')}
                value={t('practical.volumeValue', { value: receiverTotalMl(state).toFixed(1) })}
              />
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
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('practical.chart')}</Text>
              <View style={styles.chart}>
                {state.history.slice(-48).map((point, index) => (
                  <View
                    key={`${point.timeS}-${index}`}
                    style={[
                      styles.chartBar,
                      {
                        height: Math.max(4, ((point.tempC - 20) / 90) * 70),
                        backgroundColor: point.tempC > 80 ? '#0ea5e9' : '#f59e0b',
                      },
                    ]}
                  />
                ))}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('practical.fractions')}</Text>
              {state.fractions.length === 0 ? (
                <Text style={styles.hint}>{t('practical.noFractions')}</Text>
              ) : (
                state.fractions.map((fraction) => (
                  <Text key={fraction.number} style={styles.bullet}>
                    {t('practical.fractionRow', {
                      number: fraction.number,
                      volume: fraction.volumeMl.toFixed(1),
                      a: Math.round(fraction.aPercent),
                    })}
                  </Text>
                ))
              )}
            </View>
          </>
        ) : null}

        {step === 'explain' ? (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('practical.observation')}</Text>
              {content.observation.map((line) => (
                <Text key={line} style={styles.bullet}>
                  ✓ {line}
                </Text>
              ))}
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('practical.explanation')}</Text>
              {content.explanation.map((line) => (
                <Text key={line} style={styles.bullet}>
                  → {line}
                </Text>
              ))}
            </View>
          </>
        ) : null}

        {step === 'assess' ? (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('practical.quizTitle')}</Text>
              <PracticalQuiz
                questions={content.questions}
                onSubmit={(score, total) => saveScore('post', score, total)}
              />
            </View>
            {preScore && postScore ? (
              <Text style={styles.gain}>
                {t('practical.gain', {
                  pre: preScore.score,
                  preTotal: preScore.total,
                  post: postScore.score,
                  postTotal: postScore.total,
                })}
              </Text>
            ) : null}
          </>
        ) : null}

        <View style={styles.navRow}>
          <TouchableOpacity
            style={[styles.navButton, !previousStep && styles.navHidden]}
            onPress={() => previousStep && setStep(previousStep)}
            disabled={!previousStep}
          >
            <Text style={styles.navText}>{t('practical.previous')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.navButton, styles.navPrimary, !nextStep && styles.navHidden]}
            onPress={() => nextStep && setStep(nextStep)}
            disabled={!nextStep}
          >
            <Text style={styles.navPrimaryText}>{t('practical.next')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.readout}>
      <Text style={styles.readoutLabel}>{label}</Text>
      <Text style={styles.readoutValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f1f5f9' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, gap: 8 },
  backButton: { minHeight: 44, justifyContent: 'center' },
  backButtonText: { fontSize: 13, fontWeight: '700', color: '#1d4ed8' },
  headerBadges: { marginLeft: 'auto', flexDirection: 'row', gap: 6 },
  badge: { backgroundColor: '#dbeafe', color: '#1e40af', fontSize: 11, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  badgeMuted: { backgroundColor: '#e2e8f0', color: '#475569', fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  titleBlock: { paddingHorizontal: 14, paddingBottom: 6 },
  title: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  topic: { fontSize: 12, color: '#64748b', marginTop: 2 },
  stepsNav: { paddingHorizontal: 14, paddingBottom: 8, gap: 6 },
  stepPill: { paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', borderRadius: 999, backgroundColor: '#e2e8f0' },
  stepPillActive: { backgroundColor: '#2563eb' },
  stepPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  stepPillTextActive: { color: '#ffffff' },
  content: { padding: 14, gap: 12, paddingBottom: 40 },
  card: { backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', padding: 14, gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  body: { fontSize: 13, lineHeight: 19, color: '#334155' },
  bullet: { fontSize: 13, lineHeight: 19, color: '#334155' },
  hint: { fontSize: 12, color: '#64748b', lineHeight: 18 },
  saved: { fontSize: 11, fontWeight: '700', color: '#047857' },
  option: { minHeight: 44, borderRadius: 9, borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 12, justifyContent: 'center' },
  optionActive: { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
  optionText: { fontSize: 13, color: '#1e293b' },
  feedback: { fontSize: 12, fontWeight: '600', lineHeight: 17, borderRadius: 8, padding: 8 },
  feedbackGood: { backgroundColor: '#ecfdf5', color: '#065f46' },
  feedbackWarn: { backgroundColor: '#fffbeb', color: '#92400e' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  equipmentGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  piece: { minHeight: 36, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 8, justifyContent: 'center' },
  pieceDone: { borderColor: '#a7f3d0', backgroundColor: '#ecfdf5' },
  pieceText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  pieceTextDone: { color: '#047857' },
  message: { fontSize: 12, fontWeight: '600', borderRadius: 8, padding: 8, lineHeight: 17 },
  messageError: { backgroundColor: '#fff1f2', color: '#9f1239' },
  messageInfo: { backgroundColor: '#f1f5f9', color: '#334155' },
  readoutGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  readout: { width: '48%', backgroundColor: '#ffffff', borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', padding: 10, gap: 2 },
  readoutLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', color: '#64748b' },
  readoutValue: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 80 },
  chartBar: { flex: 1, borderRadius: 2, minWidth: 2 },
  gain: { backgroundColor: '#eff6ff', borderRadius: 10, padding: 12, fontSize: 13, fontWeight: '700', color: '#1e3a8a' },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  navButton: { minHeight: 46, paddingHorizontal: 18, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  navText: { fontSize: 13, fontWeight: '700', color: '#334155' },
  navPrimary: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  navPrimaryText: { fontSize: 13, fontWeight: '700', color: '#ffffff' },
  navHidden: { opacity: 0 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 },
  emptyText: { fontSize: 14, color: '#334155' },
})
