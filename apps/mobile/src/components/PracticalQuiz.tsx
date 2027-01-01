import React, { useMemo, useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { PracticalQuestion } from '@bz/core'

interface PracticalQuizProps {
  questions: PracticalQuestion[]
  onSubmit?(score: number, total: number): void
}

export function PracticalQuiz({ questions, onSubmit }: PracticalQuizProps) {
  const { t } = useTranslation()
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [submitted, setSubmitted] = useState(false)

  const score = useMemo(
    () => questions.reduce((total, question) => total + (answers[question.id] === question.answer ? 1 : 0), 0),
    [answers, questions],
  )
  const answered = questions.every((question) => answers[question.id] !== undefined)

  const submit = () => {
    if (!answered) return
    setSubmitted(true)
    onSubmit?.(score, questions.length)
  }

  return (
    <View style={styles.wrapper}>
      {questions.map((question, index) => (
        <View key={question.id} style={styles.card}>
          <Text style={styles.prompt}>
            {index + 1}. {question.prompt}
          </Text>
          {question.options.map((option, optionIndex) => {
            const active = answers[question.id] === optionIndex
            const correct = submitted && optionIndex === question.answer
            const wrong = submitted && active && optionIndex !== question.answer
            return (
              <TouchableOpacity
                key={option}
                style={[
                  styles.option,
                  active && styles.optionActive,
                  correct && styles.optionCorrect,
                  wrong && styles.optionWrong,
                ]}
                disabled={submitted}
                onPress={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={styles.optionLetter}>{String.fromCharCode(65 + optionIndex)}</Text>
                <Text style={styles.optionText}>{option}</Text>
              </TouchableOpacity>
            )
          })}
          {submitted ? (
            <Text style={[styles.feedback, answers[question.id] === question.answer ? styles.good : styles.bad]}>
              {answers[question.id] === question.answer ? t('practical.correct') : t('practical.incorrect')} —{' '}
              {question.explanation}
            </Text>
          ) : null}
        </View>
      ))}

      {submitted ? (
        <View style={styles.resultCard}>
          <Text style={styles.resultText}>{t('practical.quizScore', { score, total: questions.length })}</Text>
          <TouchableOpacity
            style={styles.retry}
            onPress={() => {
              setAnswers({})
              setSubmitted(false)
            }}
            accessibilityRole="button"
          >
            <Text style={styles.retryText}>{t('practical.quizAgain')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.submit, !answered && styles.disabled]}
          onPress={submit}
          disabled={!answered}
          accessibilityRole="button"
        >
          <Text style={styles.submitText}>{t('practical.submit')}</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { gap: 12 },
  card: { backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', padding: 14, gap: 8 },
  prompt: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  option: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#ffffff',
  },
  optionActive: { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
  optionCorrect: { borderColor: '#10b981', backgroundColor: '#ecfdf5' },
  optionWrong: { borderColor: '#f43f5e', backgroundColor: '#fff1f2' },
  optionLetter: { fontSize: 12, fontWeight: '800', color: '#475569', width: 18, textAlign: 'center' },
  optionText: { flex: 1, fontSize: 13, color: '#1e293b' },
  feedback: { fontSize: 12, fontWeight: '600', lineHeight: 17 },
  good: { color: '#047857' },
  bad: { color: '#be123c' },
  resultCard: {
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    padding: 14,
    gap: 10,
  },
  resultText: { fontSize: 14, fontWeight: '700', color: '#1e3a8a' },
  retry: {
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#93c5fd',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: { fontSize: 13, fontWeight: '700', color: '#1d4ed8' },
  submit: {
    minHeight: 46,
    borderRadius: 10,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  disabled: { opacity: 0.45 },
})
