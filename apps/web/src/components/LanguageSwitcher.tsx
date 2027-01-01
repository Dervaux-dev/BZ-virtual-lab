import { useTranslation } from 'react-i18next'

const LANGUAGES = [
  { id: 'en', label: 'English' },
  { id: 'rw', label: 'Kinyarwanda' },
  { id: 'fr', label: 'Français' },
]

export function LanguageSwitcher({
  dark = false,
  variant,
}: {
  dark?: boolean
  variant?: 'blue' | 'slate'
}) {
  const { i18n } = useTranslation()
  const current = i18n.language.split('-')[0]

  let className = 'rounded border border-[#c7d8cd] bg-white px-2 py-1 text-xs text-[#0b3d2c] outline-none'
  if (variant === 'blue') {
    className = 'rounded-lg border border-[#cbd2f7] bg-white px-2 py-1 text-xs text-[#172554] outline-none'
  } else if (variant === 'slate') {
    className = 'rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 outline-none'
  } else if (dark) {
    className = 'rounded border border-[#2f6b45] bg-[#12503a] px-2 py-1 text-xs text-white outline-none'
  }

  return (
    <select
      aria-label="Language"
      value={current}
      onChange={(event) => void i18n.changeLanguage(event.target.value)}
      className={className}
    >
      {LANGUAGES.map((language) => (
        <option key={language.id} value={language.id}>
          {language.label}
        </option>
      ))}
    </select>
  )
}
