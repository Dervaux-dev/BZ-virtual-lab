import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  type ElementFamily,
  type PeriodicElement,
  PERIODIC_ELEMENTS,
  FAMILIES,
} from '@bz/core'

export type { ElementFamily, PeriodicElement }
export { PERIODIC_ELEMENTS }

const FAMILY_COLORS: Record<ElementFamily, string> = {
  alkali: 'border-rose-300 bg-rose-100 text-rose-900 hover:bg-rose-200',
  alkalineEarth: 'border-orange-300 bg-orange-100 text-orange-900 hover:bg-orange-200',
  transition: 'border-amber-300 bg-amber-100 text-amber-950 hover:bg-amber-200',
  postTransition: 'border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200',
  metalloid: 'border-emerald-300 bg-emerald-100 text-emerald-900 hover:bg-emerald-200',
  reactiveNonmetal: 'border-lime-300 bg-lime-100 text-lime-900 hover:bg-lime-200',
  halogen: 'border-teal-300 bg-teal-100 text-teal-900 hover:bg-teal-200',
  nobleGas: 'border-sky-300 bg-sky-100 text-sky-900 hover:bg-sky-200',
  lanthanide: 'border-violet-300 bg-violet-100 text-violet-900 hover:bg-violet-200',
  actinide: 'border-fuchsia-300 bg-fuchsia-100 text-fuchsia-900 hover:bg-fuchsia-200',
}

export function PeriodicTable({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(PERIODIC_ELEMENTS[0]!)
  const normalizedQuery = query.trim().toLowerCase()

  const visibleElements = useMemo(
    () =>
      new Set(
        PERIODIC_ELEMENTS.filter(
          (element) =>
            !normalizedQuery ||
            element.name.toLowerCase().includes(normalizedQuery) ||
            element.symbol.toLowerCase().includes(normalizedQuery) ||
            String(element.number) === normalizedQuery,
        ).map((element) => element.number),
      ),
    [normalizedQuery],
  )

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-6"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="flex max-h-[92vh] w-full max-w-[1500px] flex-col overflow-hidden rounded-2xl border border-blue-200 bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="periodic-table-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex flex-wrap items-center gap-3 border-b border-blue-100 bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-900 px-4 py-4 text-white sm:px-6">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-cyan-300">
              {t('periodic.eyebrow')}
            </p>
            <h2 id="periodic-table-title" className="mt-1 text-xl font-bold sm:text-2xl">
              {t('periodic.title')}
            </h2>
          </div>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('periodic.search')}
            aria-label={t('periodic.search')}
            className="w-full rounded-lg border border-blue-700 bg-blue-950/70 px-3 py-2 text-sm text-white outline-none placeholder:text-blue-300 focus:border-cyan-300 sm:w-64"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-blue-500/60 px-3 py-2 text-sm font-semibold text-blue-50 transition hover:bg-white/10"
          >
            {t('common.close')}
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-auto p-3 sm:p-5">
          <div className="overflow-x-auto pb-2">
            <div className="grid min-w-[900px] grid-cols-[repeat(18,minmax(0,1fr))] grid-rows-[repeat(9,minmax(54px,auto))] gap-1.5">
              {PERIODIC_ELEMENTS.map((element) => (
                <button
                  key={element.number}
                  type="button"
                  aria-label={`${element.name}, ${t('periodic.atomicNumber')} ${element.number}`}
                  aria-pressed={selected.number === element.number}
                  onClick={() => setSelected(element)}
                  disabled={!visibleElements.has(element.number)}
                  style={{ gridColumn: element.group, gridRow: element.period }}
                  className={`flex min-w-0 flex-col items-center justify-center rounded-lg border px-0.5 py-1 text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-700 disabled:pointer-events-none disabled:invisible ${FAMILY_COLORS[element.family]} ${selected.number === element.number ? 'ring-2 ring-blue-700 ring-offset-1' : ''}`}
                >
                  <span className="w-full truncate text-left text-[8px] leading-none sm:text-[9px]">
                    {element.number}
                  </span>
                  <span className="text-sm font-extrabold leading-tight sm:text-base">
                    {element.symbol}
                  </span>
                  <span className="hidden max-w-full truncate text-[8px] leading-tight xl:block">
                    {element.name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {FAMILIES.map((family) => (
              <span
                key={family}
                className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${FAMILY_COLORS[family]}`}
              >
                {t(`periodic.families.${family}`)}
              </span>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-100 bg-blue-50 p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                {t('periodic.selected')}
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {selected.name}{' '}
                <span className="font-medium text-slate-500">({selected.symbol})</span>
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {t('periodic.families.' + selected.family)}
              </p>
            </div>
            <div className="rounded-lg bg-white px-5 py-3 text-center shadow-sm">
              <p className="text-3xl font-black text-blue-800">{selected.number}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {t('periodic.atomicNumber')}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
