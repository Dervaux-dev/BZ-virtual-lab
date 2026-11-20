import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import { useCatalog } from '../../store/catalog'
import { useSession } from '../../store/session'

export function SubjectPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const subjects = useCatalog((state) => state.subjects)
  const loadSubjects = useCatalog((state) => state.loadSubjects)
  const error = useCatalog((state) => state.error)
  const user = useSession((state) => state.user)
  const logout = useSession((state) => state.logout)

  useEffect(() => {
    void loadSubjects()
  }, [loadSubjects])

  const handleLogout = (): void => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-[#eef2ef]">
      <header className="bg-[#0b3d2c] px-6 py-4 text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#9fd3b4]">
            {t('app.name')}
          </p>
          <div className="ml-auto flex items-center gap-3">
            <LanguageSwitcher dark />
            {user && (
              <span className="text-sm text-[#cfe9da]">
                {t('subjects.welcome')} {user.name}
              </span>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="rounded border border-[#2f6b45] px-3 py-1 text-xs font-semibold text-[#cfe9da] hover:bg-[#12503a]"
            >
              {t('common.logout')}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <h1 className="text-3xl font-semibold text-[#0b3d2c]">{t('subjects.title')}</h1>
        <p className="mt-2 text-sm text-[#4b6b5a]">{t('subjects.subtitle')}</p>

        {error && (
          <p className="mt-6 rounded-md border border-[#f0c9c9] bg-[#fdecec] px-4 py-3 text-sm text-[#a12d2d]">
            {error}
          </p>
        )}

        {subjects.length === 0 && !error && (
          <p className="mt-8 text-sm text-[#4b6b5a]">{t('common.loading')}</p>
        )}

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject) => (
            <button
              key={subject.id}
              type="button"
              onClick={() => navigate(`/lab/${subject.id}`)}
              className="group flex h-full flex-col rounded-xl border border-[#d6e2da] bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              style={{ borderTop: `4px solid ${subject.color}` }}
            >
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white"
                style={{ backgroundColor: subject.color }}
              >
                {t(subject.nameKey).slice(0, 2)}
              </span>
              <h2 className="mt-4 text-xl font-semibold text-[#0b3d2c]">{t(subject.nameKey)}</h2>
              <p className="mt-2 flex-1 text-sm text-[#4b6b5a]">{t(subject.descriptionKey)}</p>
              <span className="mt-5 text-sm font-semibold text-[#2f6b45] group-hover:underline">
                {t('subjects.open')} →
              </span>
            </button>
          ))}
        </div>
      </main>
    </div>
  )
}
