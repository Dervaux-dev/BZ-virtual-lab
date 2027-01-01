import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError } from '../../lib/api'
import { useSession } from '../../store/session'

export function FeedbackForm() {
  const { t } = useTranslation()
  const user = useSession((state) => state.user)
  const isGuest = useSession((state) => state.isGuest)
  const [rating, setRating] = useState(5)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  if (isGuest || !user) return null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await api.createFeedback({ message: message.trim(), rating })
      setMessage('')
      setSent(true)
      window.setTimeout(() => setSent(false), 4000)
    } catch (requestError) {
      setError(
        requestError instanceof ApiError ? requestError.message : t('feedback.sendFailed'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="mt-10 rounded-xl border border-[#e0e3fb] bg-white p-6 shadow-sm">
      <h2 className="text-xl font-semibold text-[#172554]">{t('feedback.title')}</h2>
      <p className="mt-1 text-sm text-[#6470a3]">{t('feedback.subtitle')}</p>
      <form className="mt-4 space-y-3" onSubmit={handleSubmit}>
        <div className="flex items-center gap-1" role="radiogroup" aria-label={t('feedback.rating')}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              onClick={() => setRating(value)}
              className={`text-2xl leading-none transition ${value <= rating ? 'text-amber-400' : 'text-[#cbd2f7]'}`}
              aria-label={`${value}/5`}
            >
              ★
            </button>
          ))}
        </div>
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          required
          rows={3}
          maxLength={2000}
          placeholder={t('feedback.placeholder')}
          className="w-full rounded-lg border border-[#cbd2f7] px-3 py-2 text-sm outline-none focus:border-[#6268d9]"
        />
        {error && <p className="text-sm text-[#a12d2d]">{error}</p>}
        {sent && <p className="text-sm font-medium text-[#1f7a45]">{t('feedback.thanks')}</p>}
        <button
          type="submit"
          disabled={submitting || message.trim().length === 0}
          className="rounded-lg bg-[#6268d9] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5359c4] disabled:opacity-50"
        >
          {submitting ? t('common.loading') : t('feedback.send')}
        </button>
      </form>
    </section>
  )
}
