import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import type { User } from '../../lib/types'
import { EXPLORATION_ORDER } from '../../store/exploration'

interface StudentStartCardProps {
  user: User
  isGuest: boolean
}

// First thing a new student sees on the subject page: a plain-language
// explanation of how the lab game works and a quick way into any lab.
export function StudentStartCard({ user, isGuest }: StudentStartCardProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const firstName = user.name.trim().split(/\s+/)[0] || user.name

  const intro = isGuest
    ? t('subjects.greetingGuest')
    : user.schoolName
      ? t('subjects.greetingAccess', { school: user.schoolName })
      : t('subjects.greetingTrial')

  const steps = [
    { title: t('subjects.step1Title'), body: t('subjects.step1Body') },
    { title: t('subjects.step2Title'), body: t('subjects.step2Body') },
    { title: t('subjects.step3Title'), body: t('subjects.step3Body') },
  ]

  return (
    <section
      className="mt-6 rounded-2xl border border-[#d9ddfb] bg-white p-5 shadow-[0_10px_30px_rgba(39,49,119,0.06)]"
      aria-label={t('subjects.startEyebrow')}
    >
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6268d9]">
          {t('subjects.startEyebrow')}
        </p>
        <h2 className="mt-1 text-xl font-semibold text-[#172554]">
          {t('subjects.greeting', { name: firstName })}
        </h2>
        <p className="mt-1 text-sm text-[#4c559b]">{intro}</p>
      </div>

      <p className="mt-3 max-w-3xl text-sm leading-6 text-[#6470a3]">{t('subjects.startIntro')}</p>

      <ol className="mt-4 grid gap-3 md:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="rounded-xl border border-[#e6e8fc] bg-[#f8f9ff] p-3">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#6268d9] text-xs font-bold text-white">
              {index + 1}
            </span>
            <strong className="mt-2 block text-sm text-[#172554]">{step.title}</strong>
            <span className="mt-1 block text-xs leading-5 text-[#6470a3]">{step.body}</span>
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {EXPLORATION_ORDER.map((subject) => (
          <button
            key={subject}
            type="button"
            onClick={() => navigate(`/lab/${subject}`)}
            className="inline-flex items-center gap-2 rounded-full border border-[#cbd2f7] bg-white px-3 py-1.5 text-xs font-semibold text-[#4c559b] transition hover:border-[#6268d9] hover:text-[#6268d9]"
          >
            {t(`subjects.${subject}`)}
            <span className="opacity-80">→</span>
          </button>
        ))}
      </div>
    </section>
  )
}
