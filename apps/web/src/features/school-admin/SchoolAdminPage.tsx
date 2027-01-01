import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import { api, ApiError, type Feedback, type SchoolAccessCode } from '../../lib/api'
import { useSession } from '../../store/session'

function formatDate(value: string | null): string {
  if (!value) return ''
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
}

export function SchoolAdminPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useSession((state) => state.user)
  const logout = useSession((state) => state.logout)
  const [codes, setCodes] = useState<SchoolAccessCode[]>([])
  const [expiresAt, setExpiresAt] = useState('')
  const [maxUses, setMaxUses] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([])
  const [feedbackLoading, setFeedbackLoading] = useState(true)

  const loadCodes = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError('')
    try {
      setCodes(await api.listSchoolCodes())
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : t('schoolAdmin.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void loadCodes()
    void (async () => {
      try {
        setFeedbacks(await api.listFeedback())
      } catch {
        // Feedback list is supplementary; failure must not block the page.
      } finally {
        setFeedbackLoading(false)
      }
    })()
  }, [loadCodes])

  const handleCreate = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const created = await api.createSchoolCode({
        expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59.999`).toISOString() : null,
        maxUses: maxUses ? Number(maxUses) : null,
      })
      setCodes((current) => [created, ...current])
      setExpiresAt('')
      setMaxUses('')
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : t('schoolAdmin.createFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopy = async (code: SchoolAccessCode): Promise<void> => {
    await navigator.clipboard.writeText(code.code)
    setCopiedId(code.id)
    window.setTimeout(() => setCopiedId(null), 1500)
  }

  const handleDeactivate = async (code: SchoolAccessCode): Promise<void> => {
    if (!window.confirm(t('schoolAdmin.deactivateConfirm'))) return
    setError('')
    try {
      const updated = await api.deactivateSchoolCode(code.id)
      setCodes((current) => current.map((item) => (item.id === updated.id ? updated : item)))
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : t('schoolAdmin.deactivateFailed'))
    }
  }

  const handleFeedbackStatus = async (
    feedback: Feedback,
    status: Feedback['status'],
  ): Promise<void> => {
    try {
      const updated = await api.updateFeedbackStatus(feedback.id, status)
      setFeedbacks((current) => current.map((item) => (item.id === updated.id ? updated : item)))
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : t('schoolAdmin.loadFailed'))
    }
  }

  const handleLogout = (): void => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-[#f4f5ff] text-[#172554] print:bg-white">
      <header className="border-b border-[#e1e4fb] bg-white px-6 py-4 print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
          <div>
            <p className="text-lg font-bold">{t('app.name')}</p>
            <p className="text-xs text-[#6470a3]">{user?.schoolName}</p>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-[#cbd2f7] px-3 py-2 text-sm font-semibold text-[#6268d9]"
            >
              {t('common.logout')}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <section className="print:hidden">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6268d9]">
            {t('schoolAdmin.school')}
          </p>
          <h1 className="mt-2 text-3xl font-bold">{t('schoolAdmin.title')}</h1>
          <p className="mt-2 text-sm text-[#6470a3]">{t('schoolAdmin.subtitle')}</p>

          <form
            onSubmit={handleCreate}
            className="mt-8 grid gap-4 rounded-xl border border-[#e0e3fb] bg-white p-6 shadow-sm md:grid-cols-[1fr_1fr_1fr_auto] md:items-end"
          >
            <label className="block text-sm font-medium">
              <span className="mb-1 block">{t('schoolAdmin.expiresAt')}</span>
              <input
                type="date"
                value={expiresAt}
                onChange={(event) => setExpiresAt(event.target.value)}
                min={new Date().toISOString().slice(0, 10)}
                className="w-full rounded-lg border border-[#cbd2f7] px-3 py-2"
              />
              <span className="mt-1 block text-xs text-[#6470a3]">{t('schoolAdmin.noExpiry')}</span>
            </label>
            <label className="block text-sm font-medium">
              <span className="mb-1 block">{t('schoolAdmin.maxUses')}</span>
              <input
                type="number"
                min="1"
                max="100000"
                value={maxUses}
                onChange={(event) => setMaxUses(event.target.value)}
                placeholder={t('schoolAdmin.unlimited')}
                className="w-full rounded-lg border border-[#cbd2f7] px-3 py-2"
              />
            </label>
            <div />
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#6268d9] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? t('schoolAdmin.creating') : t('schoolAdmin.create')}
            </button>
          </form>

          {error && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <section className="mt-10">
            <h2 className="text-xl font-semibold">{t('schoolAdmin.activeCodes')}</h2>
            {loading ? (
              <p className="mt-4 text-sm text-[#6470a3]">{t('common.loading')}</p>
            ) : codes.length === 0 ? (
              <p className="mt-4 text-sm text-[#6470a3]">{t('schoolAdmin.noCodes')}</p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-[#e0e3fb] bg-white">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-[#f4f5ff] text-xs uppercase tracking-wide text-[#6470a3]">
                    <tr>
                      <th className="px-4 py-3">{t('schoolAdmin.code')}</th>
                      <th className="px-4 py-3">{t('schoolAdmin.status')}</th>
                      <th className="px-4 py-3">{t('schoolAdmin.used')}</th>
                      <th className="px-4 py-3">{t('schoolAdmin.expires')}</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {codes.map((code) => (
                      <tr key={code.id} className="border-t border-[#e0e3fb]">
                        <td className="px-4 py-4 font-mono font-semibold">{code.code}</td>
                        <td className="px-4 py-4">
                          <span
                            className={`rounded-full px-2 py-1 text-xs font-semibold ${
                              code.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {code.active ? t('schoolAdmin.active') : t('schoolAdmin.inactive')}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          {code.usedCount} / {code.maxUses ?? t('schoolAdmin.unlimited')}
                        </td>
                        <td className="px-4 py-4">{formatDate(code.expiresAt) || t('schoolAdmin.never')}</td>
                        <td className="px-4 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => void handleCopy(code)}
                              className="rounded-lg border border-[#cbd2f7] px-3 py-1.5 text-xs font-semibold text-[#6268d9]"
                            >
                              {copiedId === code.id ? t('schoolAdmin.copied') : t('schoolAdmin.copy')}
                            </button>
                            {code.active && (
                              <button
                                type="button"
                                onClick={() => void handleDeactivate(code)}
                                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700"
                              >
                                {t('schoolAdmin.deactivate')}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="mt-10">
            <h2 className="text-xl font-semibold">{t('schoolAdmin.feedbackTitle')}</h2>
            <p className="mt-1 text-sm text-[#6470a3]">{t('schoolAdmin.feedbackSubtitle')}</p>
            {feedbackLoading ? (
              <p className="mt-4 text-sm text-[#6470a3]">{t('common.loading')}</p>
            ) : feedbacks.length === 0 ? (
              <p className="mt-4 text-sm text-[#6470a3]">{t('schoolAdmin.noFeedback')}</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {feedbacks.map((feedback) => (
                  <li key={feedback.id} className="rounded-xl border border-[#e0e3fb] bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-[#172554]">
                          {'★'.repeat(feedback.rating)}
                          <span className="text-[#cbd2f7]">{'★'.repeat(5 - feedback.rating)}</span>
                        </div>
                        <p className="mt-1 text-sm text-[#3b4677]">{feedback.message}</p>
                        <p className="mt-1 text-xs text-[#7b86ab]">{formatDate(feedback.createdAt)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-semibold ${
                            feedback.status === 'open'
                              ? 'bg-amber-100 text-amber-700'
                              : feedback.status === 'corrected'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {t(`schoolAdmin.feedbackStatus.${feedback.status}`)}
                        </span>
                        {feedback.status !== 'corrected' && (
                          <button
                            type="button"
                            onClick={() => void handleFeedbackStatus(feedback, 'corrected')}
                            className="rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700"
                          >
                            {t('schoolAdmin.markCorrected')}
                          </button>
                        )}
                        {feedback.status !== 'dismissed' && (
                          <button
                            type="button"
                            onClick={() => void handleFeedbackStatus(feedback, 'dismissed')}
                            className="rounded-lg border border-[#cbd2f7] px-3 py-1.5 text-xs font-semibold text-[#6268d9]"
                          >
                            {t('schoolAdmin.dismiss')}
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>

        {codes.length > 0 && (
          <section className="mx-auto max-w-xl rounded-xl border border-[#d8dcec] bg-white p-8 print:block">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6268d9]">{user?.schoolName}</p>
            <h2 className="mt-3 text-2xl font-bold">{t('schoolAdmin.instructionsTitle')}</h2>
            <p className="mt-3 text-sm leading-6">{t('schoolAdmin.instructions')}</p>
            <div className="mt-6 rounded-lg bg-[#f4f5ff] p-5 text-center">
              <p className="text-xs uppercase tracking-wider text-[#6470a3]">{t('schoolAdmin.code')}</p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-wider">{codes[0].code}</p>
            </div>
            <p className="mt-6 text-sm">
              <strong>{t('app.name')}:</strong> https://bz-virtual-lab-rwanda.vercel.app
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="mt-6 rounded-lg bg-[#6268d9] px-5 py-2.5 text-sm font-semibold text-white print:hidden"
            >
              {t('schoolAdmin.print')}
            </button>
          </section>
        )}
      </main>
    </div>
  )
}
