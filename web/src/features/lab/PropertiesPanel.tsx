import { useTranslation } from 'react-i18next'
import { LabActionsPanel } from './LabActionsPanel'
import type { Item, ItemType, PropertyField, Subject } from '../../lib/types'
import { useCatalog } from '../../store/catalog'
import { useExperiment } from '../../store/experiment'

const EMPTY_TYPES: ItemType[] = []

function displayValue(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  return ''
}

export function PropertiesPanel({ subject }: { subject: Subject }) {
  const { t } = useTranslation()
  const chemistry = subject === 'chemistry'
  const physicsDashboard = subject === 'physics'
  const textClass = chemistry || physicsDashboard ? 'text-[#172554]' : 'text-[#0b3d2c]'
  const inputClass = `w-full rounded-md border bg-white px-2 py-1.5 text-sm outline-none ${
    chemistry
      ? 'border-[#c3d5f4] text-[#172554] focus:border-[#2563eb]'
      : 'border-[#c7d8cd] text-[#0b3d2c] focus:border-[#2f6b45]'
  }`
  const items = useExperiment((state) => state.items)
  const selectedId = useExperiment((state) => state.selectedId)
  const updateItemLabel = useExperiment((state) => state.updateItemLabel)
  const updateItemRotation = useExperiment((state) => state.updateItemRotation)
  const updateItemProp = useExperiment((state) => state.updateItemProp)
  const removeItem = useExperiment((state) => state.removeItem)

  const catalogTypes = useCatalog((state) => state.itemsBySubject[subject]) ?? EMPTY_TYPES
  const item: Item | undefined = items.find((candidate) => candidate.id === selectedId)
  const type = catalogTypes.find((candidate) => candidate.id === item?.typeId)

  const renderField = (field: PropertyField, target: Item): JSX.Element => {
    const value = target.props[field.key]

    if (field.type === 'boolean') {
      return (
        <label key={field.key} className={`flex items-center gap-2 text-sm ${textClass}`}>
          <input
            type="checkbox"
            checked={value === true}
            onChange={(event) => updateItemProp(target.id, field.key, event.target.checked)}
            className={`h-4 w-4 ${chemistry ? 'accent-[#2563eb]' : 'accent-[#2f6b45]'}`}
          />
          <span>{field.label}</span>
        </label>
      )
    }

    if (field.type === 'select') {
      return (
        <label key={field.key} className={`block text-sm font-medium ${textClass}`}>
          <span className="mb-1 block">{field.label}</span>
          <select
            className={inputClass}
            value={displayValue(value)}
            onChange={(event) => updateItemProp(target.id, field.key, event.target.value)}
          >
            {(field.options ?? []).map((option) => (
              <option key={option} value={option}>
                {option === 'none'
                  ? t('common.none')
                  : t(`items.${option.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())}`, {
                      defaultValue: option.replace(/-/g, ' '),
                    })}
              </option>
            ))}
          </select>
        </label>
      )
    }

    if (field.type === 'number') {
      return (
        <label key={field.key} className={`block text-sm font-medium ${textClass}`}>
          <span className="mb-1 flex items-center justify-between">
            <span>{field.label}</span>
            {field.unit && <span className="text-[11px] font-normal text-[#7a8aa8]">{field.unit}</span>}
          </span>
          <input
            type="number"
            className={inputClass}
            value={typeof value === 'number' ? value : ''}
            min={field.min}
            max={field.max}
            step={field.step}
            onChange={(event) => {
              const parsed = Number(event.target.value)
              if (Number.isFinite(parsed)) updateItemProp(target.id, field.key, parsed)
            }}
          />
        </label>
      )
    }

    return (
      <label key={field.key} className={`block text-sm font-medium ${textClass}`}>
        <span className="mb-1 block">{field.label}</span>
        <input
          type="text"
          className={inputClass}
          value={displayValue(value)}
          onChange={(event) => updateItemProp(target.id, field.key, event.target.value)}
        />
      </label>
    )
  }

  return (
    <aside className={`flex min-h-0 flex-col ${physicsDashboard ? 'rounded-xl border border-[#e2e8f0] bg-white' : chemistry ? 'bg-[#f3f7ff]' : 'border-l border-[#d6e2da] bg-[#f7faf8]'}`}>
    <header className={`border-b px-3 py-2 ${physicsDashboard ? 'border-[#e2e8f0] bg-white' : chemistry ? 'border-[#d5e3fb] bg-[#dce9ff]' : 'border-[#d6e2da] bg-[#e6efe9]'}`}>
      <h2 className={`text-xs font-bold uppercase tracking-widest ${chemistry ? 'text-[#1d4ed8]' : 'text-[#0f172a]'}`}>
          {t('panels.properties')}
        </h2>
      </header>

      <div className={`min-h-0 space-y-4 p-3 ${physicsDashboard ? '' : 'flex-1 overflow-auto'}`}>
        {!item || !type ? (
          <p className={`text-xs ${chemistry ? 'text-[#536b91]' : 'text-[#4b6b5a]'}`}>{t('properties.empty')}</p>
        ) : (
          <>
            <div>
              <p className={`text-sm font-semibold ${textClass}`}>{t(type.nameKey)}</p>
              <p className={`text-[11px] uppercase tracking-wide ${chemistry ? 'text-[#7186a8]' : 'text-[#7a9487]'}`}>{type.category}</p>
            </div>

            <label className={`block text-sm font-medium ${textClass}`}>
              <span className="mb-1 block">{t('properties.label')}</span>
              <input
                type="text"
                className={inputClass}
                value={item.label}
                placeholder={t(type.nameKey)}
                onChange={(event) => updateItemLabel(item.id, event.target.value)}
              />
            </label>

            <label className={`block text-sm font-medium ${textClass}`}>
              <span className="mb-1 flex items-center justify-between">
                <span>{t('properties.rotation')}</span>
                <span className="text-[11px] font-normal text-[#7a8aa8]">deg</span>
              </span>
              <input
                type="number"
                className={inputClass}
                value={item.rotation}
                min={-180}
                max={180}
                step={15}
                onChange={(event) => {
                  const parsed = Number(event.target.value)
                  if (Number.isFinite(parsed)) updateItemRotation(item.id, parsed)
                }}
              />
            </label>

            {type.propertySchema.length === 0 ? (
              <p className={`text-xs ${chemistry ? 'text-[#536b91]' : 'text-[#4b6b5a]'}`}>{t('properties.none')}</p>
            ) : (
              type.propertySchema.map((field) => renderField(field, item))
            )}

            <button
              type="button"
              onClick={() => removeItem(item.id)}
              className="w-full rounded-md border border-[#e3b4b4] bg-[#fdecec] px-3 py-2 text-sm font-semibold text-[#a12d2d] transition hover:bg-[#f9dcdc]"
            >
              {t('properties.remove')}
            </button>
          </>
        )}

        <LabActionsPanel subject={subject} item={item} />
      </div>
    </aside>
  )
}
