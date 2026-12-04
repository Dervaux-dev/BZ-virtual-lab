import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import { api } from '../../lib/api'
import { APP_DOWNLOAD_URL } from '../../lib/config'
import { useCatalog } from '../../store/catalog'
import { useSession } from '../../store/session'

export function SubjectPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const subjects = useCatalog((state) => state.subjects)
  const loadSubjects = useCatalog((state) => state.loadSubjects)
  const error = useCatalog((state) => state.error)
  const user = useSession((state) => state.user)
  const isGuest = useSession((state) => state.isGuest)
  const logout = useSession((state) => state.logout)
  const [onTrial, setOnTrial] = useState(false)
  const [trialDaysRemaining, setTrialDaysRemaining] = useState(0)

  useEffect(() => {
    if (!isGuest) void loadSubjects()
  }, [isGuest, loadSubjects])

  useEffect(() => {
    if (isGuest) return
    let active = true
    void api
      .getBillingStatus()
      .then((status) => {
        if (!active) return
        setOnTrial(status.onTrial)
        setTrialDaysRemaining(status.trialDaysRemaining)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [isGuest])

  const handleLogout = (): void => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-[#f4f5ff]">
      <header className="border-b border-[#e1e4fb] bg-white px-6 py-4 text-[#172554]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3">
          <p className="text-sm font-bold uppercase tracking-[0.22em] text-[#6268d9]">
            {t('app.name')}
          </p>
          <div className="ml-auto flex items-center gap-3">
            <a
              href={APP_DOWNLOAD_URL}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg bg-[#6268d9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5359c4]"
            >
              {t('subjects.downloadApp')}
            </a>
            <LanguageSwitcher />
            {user && (
              <span className="text-sm text-[#6470a3]">
                {t('subjects.welcome')} {user.name}
              </span>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-[#cbd2f7] px-3 py-1 text-xs font-semibold text-[#6268d9] hover:bg-[#f4f5ff]"
            >
              {t('common.logout')}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6268d9]">Science library</p>
        <h1 className="mt-2 text-3xl font-bold text-[#172554]">{t('subjects.title')}</h1>
        <p className="mt-2 text-sm text-[#6470a3]">{t('subjects.subtitle')}</p>

        {onTrial && (
          <p className="mt-4 rounded-lg border border-[#c7d2fe] bg-[#eef2ff] px-4 py-3 text-sm font-medium text-[#3730a3]">
            {t('subjects.trialDaysLeft', { days: trialDaysRemaining })}
          </p>
        )}

        {error && (
          <p className="mt-6 rounded-md border border-[#f0c9c9] bg-[#fdecec] px-4 py-3 text-sm text-[#a12d2d]">
            {error}
          </p>
        )}

        {subjects.length === 0 && !error && (
          <p className="mt-8 text-sm text-[#6470a3]">{t('common.loading')}</p>
        )}

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject) => (
            <button
              key={subject.id}
              type="button"
              onClick={() => navigate(`/lab/${subject.id}`)}
              className="group flex h-full flex-col rounded-xl border border-[#e0e3fb] bg-white p-6 text-left shadow-[0_10px_30px_rgba(39,49,119,0.06)] transition hover:-translate-y-0.5 hover:border-[#6268d9] hover:shadow-[0_16px_35px_rgba(39,49,119,0.12)]"
              style={{ borderTop: `4px solid ${subject.color}` }}
            >
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white"
                style={{ backgroundColor: subject.color }}
              >
                {t(subject.nameKey).slice(0, 2)}
              </span>
              <h2 className="mt-4 text-xl font-semibold text-[#172554]">{t(subject.nameKey)}</h2>
              <p className="mt-2 flex-1 text-sm text-[#6470a3]">{t(subject.descriptionKey)}</p>
              <span className="mt-5 text-sm font-semibold text-[#6268d9] group-hover:underline">
                {t('subjects.open')} →
              </span>
            </button>
          ))}
        </div>
      </main>
    </div>
  )
}
