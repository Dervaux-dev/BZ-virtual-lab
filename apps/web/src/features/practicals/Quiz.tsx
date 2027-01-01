import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PracticalQuestion } from '@bz/core'

interface QuizProps {
  questions: PracticalQuestion[]
  onSubmit?(score: number, total: number): void
  submitLabel?: string
}

export function Quiz({ questions, onSubmit, submitLabel }: QuizProps) {
  const { t } = useTranslation()
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [submitted, setSubmitted] = useState(false)

  const score = useMemo(
    () => questions.reduce((total, question) => total + (answers[question.id] === question.answer ? 1 : 0), 0),
    [answers, questions],
  )
  const answered = questions.every((question) => answers[question.id] !== undefined)

  const handleSubmit = (): void => {
    if (!answered) return
    setSubmitted(true)
    onSubmit?.(score, questions.length)
  }

  const handleRetry = (): void => {
    setAnswers({})
    setSubmitted(false)
  }

  return (
    <div className="space-y-4">
      {questions.map((question, index) => {
        const selected = answers[question.id]
        const isCorrect = submitted && selected === question.answer
        return (
          <fieldset key={question.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <legend className="px-1 text-sm font-semibold text-slate-800">
              {index + 1}. {question.prompt}
            </legend>
            <div className="mt-3 space-y-2">
              {question.options.map((option, optionIndex) => {
                const active = selected === optionIndex
                const showCorrect = submitted && optionIndex === question.answer
                const showWrong = submitted && active && optionIndex !== question.answer
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={submitted}
                    onClick={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))}
                    className={[
                      'flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm',
                      showCorrect
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                        : showWrong
                          ? 'border-rose-300 bg-rose-50 text-rose-900'
                          : active
                            ? 'border-blue-500 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                    ].join(' ')}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold">
                      {String.fromCharCode(65 + optionIndex)}
                    </span>
                    {option}
                  </button>
                )
              })}
            </div>
            {submitted ? (
              <p className={`mt-3 text-xs font-semibold ${isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                {isCorrect ? t('practical.correct') : t('practical.incorrect')} — {question.explanation}
              </p>
            ) : null}
          </fieldset>
        )
      })}

      {submitted ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
          <p className="text-sm font-semibold text-blue-900">
            {t('practical.quizScore', { score, total: questions.length })}
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="min-h-11 rounded-lg border border-blue-300 bg-white px-4 text-sm font-semibold text-blue-800 hover:bg-blue-100"
          >
            {t('practical.quizAgain')}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!answered}
          className="min-h-11 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitLabel ?? t('practical.submit')}
        </button>
      )}
    </div>
  )
}
