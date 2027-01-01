import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import { APP_DOWNLOAD_URL } from '../../lib/config'
import { useSession } from '../../store/session'

const inputClass =
  'w-full rounded-lg border border-[#cbd2f7] bg-white px-3 py-2.5 text-sm text-[#172554] outline-none transition focus:border-[#6268d9] focus:ring-2 focus:ring-[#6268d9]/15'

export function AuthPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const login = useSession((state) => state.login)
  const register = useSession((state) => state.register)
  const continueGuest = useSession((state) => state.continueGuest)
  const loading = useSession((state) => state.loading)
  const error = useSession((state) => state.error)
  const clearError = useSession((state) => state.clearError)

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [schoolCode, setSchoolCode] = useState('')

  const isRegister = mode === 'register'

  const switchMode = (): void => {
    clearError()
    setMode((current) => (current === 'login' ? 'register' : 'login'))
  }

  const handleSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    try {
      if (isRegister) {
        const code = schoolCode.trim()
        await register(name, email, password, code || undefined)
        // A school code is checked during registration, so the student
        // already has access and skips the individual payment screen.
        navigate(code ? '/subjects' : '/subscribe')
      } else {
        await login(email, password)
        const user = useSession.getState().user
        navigate(user?.role === 'admin' ? '/school-admin' : '/subjects')
      }
    } catch {
      // The store exposes the error message.
    }
  }

  const handleGuest = (): void => {
    clearError()
    continueGuest()
    navigate('/subjects')
  }

  return (
    <div className="min-h-screen bg-[#f4f5ff]">
      <header className="border-b border-[#e1e4fb] bg-white/95 px-5 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div>
            <p className="text-lg font-bold tracking-tight text-[#172554]">{t('app.name')}</p>
            <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.24em] text-[#6268d9]">
              {t('app.virtualLab')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={APP_DOWNLOAD_URL}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-[#6268d9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5359c4]"
            >
              {t('subjects.downloadApp')}
            </a>
            <span className="hidden rounded-full bg-[#eceeff] px-4 py-2 text-xs font-semibold text-[#6268d9] sm:inline">
              {t('app.educationTagline')}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid min-h-[calc(100vh-73px)] max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-[1fr_430px]">
        <section className="hidden text-center lg:block">
          <div className="mx-auto max-w-[560px]">
            <p className="mx-auto w-fit rounded-full bg-[#6268d9] px-5 py-2 text-xs font-bold uppercase tracking-[0.18em] text-white">
              {t('app.exploreScience')}
            </p>
            <div className="mt-7 min-h-52 rounded-xl bg-[#6268d9] px-8 py-10 shadow-[0_20px_45px_rgba(98,104,217,0.18)]">
              <h1 className="text-4xl font-bold leading-tight text-white">{t('app.tagline')}</h1>
              <p className="mt-5 text-sm leading-6 text-[#eef0ff]">
                {t('app.interactiveDescription')}
              </p>
            </div>
            <div className="mx-auto mt-5 grid max-w-[520px] grid-cols-2 gap-4">
              <p className="rounded-lg bg-[#767cf0] px-4 py-5 text-sm font-semibold text-white">
                {t('app.buildExperiments')}
              </p>
              <p className="rounded-lg bg-[#767cf0] px-4 py-5 text-sm font-semibold text-white">
                {t('app.reviewResults')}
              </p>
            </div>
          </div>
        </section>

        <div className="mx-auto w-full max-w-md rounded-2xl border border-[#e0e3fb] bg-white p-7 shadow-[0_18px_50px_rgba(39,49,119,0.10)]">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-[#172554]">
                {t(isRegister ? 'auth.registerTitle' : 'auth.loginTitle')}
              </h2>
              <p className="mt-1 text-sm text-[#6470a3]">
                {t(isRegister ? 'auth.registerSubtitle' : 'auth.loginSubtitle')}
              </p>
              {isRegister && (
                <p className="mt-2 text-xs text-[#6470a3]">{t('billing.priceDescription')}</p>
              )}
            </div>
            <LanguageSwitcher variant="blue" />
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            {isRegister && (
              <label className="block text-sm font-medium text-[#344174]">
                <span className="mb-1 block">{t('auth.name')}</span>
                <input
                  className={inputClass}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={loading}
                  required
                  minLength={2}
                  autoComplete="name"
                />
              </label>
            )}

            {isRegister && (
              <label className="block text-sm font-medium text-[#344174]">
                <span className="mb-1 block">{t('auth.schoolCode')}</span>
                <input
                  className={inputClass}
                  value={schoolCode}
                  onChange={(event) => setSchoolCode(event.target.value.toUpperCase())}
                  disabled={loading}
                  autoCapitalize="characters"
                  autoComplete="off"
                />
                <span className="mt-1 block text-xs text-[#6470a3]">{t('auth.schoolCodeHint')}</span>
              </label>
            )}

            <label className="block text-sm font-medium text-[#344174]">
              <span className="mb-1 block">{t('auth.email')}</span>
              <input
                className={inputClass}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={loading}
                required
                autoComplete="email"
              />
            </label>

            <label className="block text-sm font-medium text-[#344174]">
              <span className="mb-1 block">{t('auth.password')}</span>
              <input
                className={inputClass}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={loading}
                required
                minLength={6}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
              />
            </label>

            {error && (
              <p className="rounded-lg border border-[#7f1d1d] bg-[#1a0a0a] px-3 py-2 text-sm text-[#fca5a5]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#6268d9] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5359c4] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                    aria-hidden="true"
                  />
                  <span role="status">{t('auth.submitting')}</span>
                </>
              ) : (
                t(isRegister ? 'auth.register' : 'auth.login')
              )}
            </button>
          </form>

          <button
            type="button"
            onClick={switchMode}
            disabled={loading}
            className="mt-5 w-full text-center text-sm font-medium text-[#6268d9] transition hover:text-[#5359c4] hover:underline"
          >
            {t(isRegister ? 'auth.switchToLogin' : 'auth.switchToRegister')}
          </button>

          {!isRegister && (
            <div className="mt-5 border-t border-[#e1e4fb] pt-4 text-center">
              <p className="mb-3 text-xs text-[#6470a3]">{t('auth.guestHint')}</p>
              <button
                type="button"
                onClick={handleGuest}
                disabled={loading}
                className="w-full rounded-lg border border-[#cbd2f7] px-4 py-2.5 text-sm font-semibold text-[#6268d9] transition hover:bg-[#f4f5ff] disabled:opacity-60"
              >
                {t('auth.continueGuest')}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
