import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AdSlot } from '../../components/AdSlot'
import type { ItemType, Subject } from '../../lib/types'
import { useCatalog } from '../../store/catalog'

const EMPTY_TYPES: ItemType[] = []

const COMPONENT_ICONS: Record<string, string> = {
  beaker: '🥣',
  'test-tube': '🧪',
  flask: '⚗️',
  burner: '🔥',
  pipette: '💧',
  balance: '⚖️',
  microscope: '🔬',
  petri: '🧫',
  slide: '▬',
  leaf: '🌿',
  pendulum: '🪀',
  spring: '〰️',
  ball: '⚽',
  battery: '🔋',
  resistor: '🔌',
  bulb: '💡',
  switch: '🎚️',
  ammeter: '🅰️',
  voltmeter: 'Ⓥ',
  lens: '🔍',
}

export function LibraryPanel({ subject }: { subject: Subject }) {
  const { t } = useTranslation()
  const chemistry = subject === 'chemistry'
  const physicsDashboard = subject === 'physics'
  const items = useCatalog((state) => state.itemsBySubject[subject]) ?? EMPTY_TYPES
  const loading = useCatalog((state) => state.loadingSubject === subject)
  const error = useCatalog((state) => state.error)

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')

  const categories = useMemo(
    () => Array.from(new Set(items.map((item) => item.category))).sort(),
    [items],
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items.filter((item) => {
      const matchesCategory = category === 'all' || item.category === category
      if (!matchesCategory) return false
      if (!needle) return true
      return t(item.nameKey).toLowerCase().includes(needle) || item.category.toLowerCase().includes(needle)
    })
  }, [items, query, category, t])

  const filterActiveClass = chemistry ? 'bg-[#2563eb] text-white' : 'bg-[#2f6b45] text-white'
  const filterIdleClass = chemistry
    ? 'border border-[#c3d5f4] bg-white text-[#1d4ed8]'
    : 'border border-[#c7d8cd] bg-white text-[#2f6b45]'

  return (
    <aside className={`flex min-h-0 flex-col ${physicsDashboard ? 'rounded-xl border border-[#e2e8f0] bg-white' : chemistry ? 'bg-[#f3f7ff]' : 'border-r border-[#d6e2da] bg-[#f7faf8]'}`}>
      <header className={`border-b px-3 py-2 ${physicsDashboard ? 'border-[#e2e8f0] bg-white' : chemistry ? 'border-[#d5e3fb] bg-[#dce9ff]' : 'border-[#d6e2da] bg-[#e6efe9]'}`}>
        <h2 className={`text-xs font-bold uppercase tracking-widest ${chemistry ? 'text-[#1d4ed8]' : 'text-[#0f172a]'}`}>
          {t('panels.library')}
        </h2>
      </header>

      <div className={`space-y-2 border-b p-3 ${physicsDashboard ? 'border-[#e2e8f0]' : chemistry ? 'border-[#d5e3fb]' : 'border-[#d6e2da]'}`}>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('library.search')}
          className={`w-full rounded-md border bg-white px-2 py-1.5 text-sm outline-none ${chemistry ? 'border-[#c3d5f4] text-[#172554] focus:border-[#2563eb]' : 'border-[#c7d8cd] text-[#0b3d2c] focus:border-[#2f6b45]'}`}
        />
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              category === 'all'
                ? filterActiveClass
                : filterIdleClass
            }`}
          >
            {t('library.all')}
          </button>
          {categories.map((candidate) => (
            <button
              key={candidate}
              type="button"
              onClick={() => setCategory(candidate)}
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                category === candidate
                  ? filterActiveClass
                  : filterIdleClass
              }`}
            >
              {t(`library.categories.${candidate}`, { defaultValue: candidate })}
            </button>
          ))}
        </div>
      </div>

      <div className={`min-h-0 p-3 ${physicsDashboard ? 'overflow-x-auto' : 'flex-1 overflow-auto'}`}>
        {loading && <p className={`text-xs ${chemistry ? 'text-[#536b91]' : 'text-[#4b6b5a]'}`}>{t('common.loading')}</p>}

        {error && <p className="text-xs text-[#a12d2d]">{t('errors.catalog')}</p>}

        {!loading && !error && filtered.length === 0 && (
          <p className={`text-xs ${chemistry ? 'text-[#536b91]' : 'text-[#4b6b5a]'}`}>{t('library.empty')}</p>
        )}

        <ul className={physicsDashboard ? 'flex min-w-max gap-2' : 'space-y-2'}>
          {filtered.map((item) => (
            <li key={item.id}>
              <div
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData('application/x-bz-item', item.id)
                  event.dataTransfer.effectAllowed = 'copy'
                }}
                className={`cursor-grab rounded-lg border bg-white px-3 py-2 transition hover:shadow-sm active:cursor-grabbing ${physicsDashboard ? 'w-36 border-[#e2e8f0] hover:border-[#2563eb]' : chemistry ? 'border-[#d5e3fb] hover:border-[#60a5fa] hover:shadow-blue-100' : 'border-[#d6e2da] hover:border-[#2f6b45]'}`}
              >
                {physicsDashboard ? (
                  <div className="flex flex-col items-center gap-1 text-center">
                    <span aria-hidden="true" className="text-2xl">{COMPONENT_ICONS[item.icon] ?? '◼️'}</span>
                    <span className="line-clamp-2 min-h-8 text-xs font-semibold text-[#172554]">{t(item.nameKey)}</span>
                    <span className="rounded bg-[#f1f5f9] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#475569]">
                      {t(`library.categories.${item.category}`, { defaultValue: item.category })}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-sm font-semibold ${chemistry ? 'text-[#172554]' : 'text-[#0b3d2c]'}`}>{t(item.nameKey)}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${chemistry ? 'bg-[#e8efff] text-[#1d4ed8]' : 'bg-[#eef6f1] text-[#2f6b45]'}`}>
                        {item.category}
                      </span>
                    </div>
                    <p className={`mt-0.5 text-[11px] ${chemistry ? 'text-[#536b91]' : 'text-[#4b6b5a]'}`}>
                      {item.propertySchema.length} settings
                    </p>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>

        <p className={`mt-4 text-[11px] ${physicsDashboard ? 'text-[#64748b]' : chemistry ? 'text-[#7186a8]' : 'text-[#7a9487]'}`}>{t('library.dragHint')}</p>

        <AdSlot className="mt-4" />
      </div>
    </aside>
  )
}
