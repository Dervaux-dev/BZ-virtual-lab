import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import { useSession } from '../../store/session'

const inputClass =
  'w-full rounded-lg border border-[#1f2a44] bg-[#0b0f19] px-3 py-2 text-sm text-white outline-none transition focus:border-[#2563eb]'

export function AuthPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const login = useSession((state) => state.login)
  const register = useSession((state) => state.register)
  const loading = useSession((state) => state.loading)
  const error = useSession((state) => state.error)
  const clearError = useSession((state) => state.clearError)

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const isRegister = mode === 'register'

  const switchMode = (): void => {
    clearError()
    setMode((current) => (current === 'login' ? 'register' : 'login'))
  }

  const handleSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    try {
      if (isRegister) {
        await register(name, email, password)
      } else {
        await login(email, password)
      }
      navigate('/subjects')
    } catch {
      // The store exposes the error message.
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-black px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#2563eb]">
            {t('app.name')}
          </p>
          <h1 className="mt-3 text-2xl font-semibold leading-snug text-white">{t('app.tagline')}</h1>
        </div>

        <div className="rounded-2xl border border-[#1e3a8a] bg-black p-7">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-white">
                {t(isRegister ? 'auth.registerTitle' : 'auth.loginTitle')}
              </h2>
              <p className="mt-1 text-sm text-[#93a4bf]">
                {t(isRegister ? 'auth.registerSubtitle' : 'auth.loginSubtitle')}
              </p>
            </div>
            <LanguageSwitcher variant="blue" />
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            {isRegister && (
              <label className="block text-sm font-medium text-[#cbd5f5]">
                <span className="mb-1 block">{t('auth.name')}</span>
                <input
                  className={inputClass}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  minLength={2}
                  autoComplete="name"
                />
              </label>
            )}

            <label className="block text-sm font-medium text-[#cbd5f5]">
              <span className="mb-1 block">{t('auth.email')}</span>
              <input
                className={inputClass}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="email"
              />
            </label>

            <label className="block text-sm font-medium text-[#cbd5f5]">
              <span className="mb-1 block">{t('auth.password')}</span>
              <input
                className={inputClass}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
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
              className="w-full rounded-lg bg-[#2563eb] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1d4ed8] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? t('auth.submitting') : t(isRegister ? 'auth.register' : 'auth.login')}
            </button>
          </form>

          <button
            type="button"
            onClick={switchMode}
            className="mt-5 w-full text-center text-sm font-medium text-[#60a5fa] transition hover:text-[#93c5fd] hover:underline"
          >
            {t(isRegister ? 'auth.switchToLogin' : 'auth.switchToRegister')}
          </button>
        </div>
      </div>
    </div>
  )
}
