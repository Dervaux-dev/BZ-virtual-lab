import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CHEMICAL_OPTIONS, REAGENTS } from '@bz/core'
import type { Item, Subject } from '../../lib/types'
import { useExperiment } from '../../store/experiment'

const VESSELS = new Set(['beaker', 'test-tube', 'flask'])

const NUDGE = 10

function reagentLabel(id: string, fallback: string): string {
  return id.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()) || fallback
}

function numberProp(props: Record<string, unknown>, key: string, fallback: number): number {
  const value = props[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function freeSpace(vessel: Item | undefined, reagentId: string): number {
  if (!vessel) return 0
  if ((REAGENTS[reagentId]?.phase ?? 'liquid') !== 'liquid') return Number.POSITIVE_INFINITY
  return numberProp(vessel.props, 'capacity', 250) - numberProp(vessel.props, 'volume', 0)
}

export function LabActionsPanel({ subject, item }: { subject: Subject; item?: Item }) {
  const { t } = useTranslation()
  const items = useExperiment((state) => state.items)
  const pour = useExperiment((state) => state.pour)
  const lastAddition = useExperiment((state) => state.lastAddition)
  const pourIntoVessel = useExperiment((state) => state.pourIntoVessel)
  const pourSelectedIntoVessel = useExperiment((state) => state.pourSelectedIntoVessel)
  const toggleBurner = useExperiment((state) => state.toggleBurner)
  const placeUnderBeaker = useExperiment((state) => state.placeUnderBeaker)
  const nudgeItem = useExperiment((state) => state.nudgeItem)
  const updateItemRotation = useExperiment((state) => state.updateItemRotation)
  const updateItemProp = useExperiment((state) => state.updateItemProp)

  const [reagent, setReagent] = useState('hydrochloric-acid')
  const [amount, setAmount] = useState(25)
  const [targetId, setTargetId] = useState('')
  const [burnerTargetId, setBurnerTargetId] = useState('')

  const vessels = useMemo(() => items.filter((candidate) => VESSELS.has(candidate.typeId)), [items])
  const chemicalOptions = useMemo(() => CHEMICAL_OPTIONS.filter((option) => option !== 'none'), [])
  const phase = REAGENTS[reagent]?.phase ?? 'liquid'
  const unit = phase === 'liquid' ? 'ml' : 'g'
  const selectedVessel = item && VESSELS.has(item.typeId) ? item : undefined
  const burner = item?.typeId === 'bunsen-burner' ? item : undefined
  const selectedContents = selectedVessel && typeof selectedVessel.props.contents === 'string' ? selectedVessel.props.contents : 'none'

  useEffect(() => {
    if (targetId && vessels.some((vessel) => vessel.id === targetId)) return
    setTargetId((selectedVessel ?? vessels[0])?.id ?? '')
  }, [selectedVessel, targetId, vessels])

  useEffect(() => {
    if (burnerTargetId && vessels.some((vessel) => vessel.id === burnerTargetId)) return
    setBurnerTargetId(vessels[0]?.id ?? '')
  }, [burnerTargetId, vessels])

  if (subject !== 'chemistry') return null

  const inputClass =
    'w-full rounded-md border border-[#c3d5f4] bg-white px-2 py-1.5 text-sm text-[#172554] outline-none focus:border-[#2563eb]'
  const buttonClass =
    'rounded-md border border-[#bfd4f5] bg-white px-2 py-1.5 text-xs font-semibold text-[#172554] transition hover:bg-[#e8f0ff] disabled:cursor-not-allowed disabled:opacity-40'
  const nameOf = (vessel: Item): string =>
    vessel.label.trim() || t(`items.${reagentLabel(vessel.typeId, vessel.typeId)}`, { defaultValue: vessel.typeId })

  const targetVessel = vessels.find((vessel) => vessel.id === targetId)
  const blockedBecause = (reagentId: string): string | null => {
    if (vessels.length === 0) return t('actions.needVessel')
    if (!targetVessel) return t('actions.needTarget')
    if (freeSpace(targetVessel, reagentId) <= 0) return t('actions.targetFull')
    return null
  }
  const pourReason = pour ? null : blockedBecause(reagent) ?? (amount <= 0 ? t('actions.invalidAmount') : null)
  const contentsReason = pour
    ? null
    : selectedVessel && targetVessel?.id === selectedVessel.id
      ? t('actions.sameVessel')
      : blockedBecause(selectedContents)

  return (
    <div className="space-y-3 rounded-lg border border-[#c3d5f4] bg-white/70 p-3">
      <h3 className="text-xs font-bold uppercase tracking-wide text-[#1d4ed8]">{t('actions.title')}</h3>

      <label className="block text-sm font-medium text-[#172554]">
        <span className="mb-1 block">{t('actions.reagent')}</span>
        <select className={inputClass} value={reagent} onChange={(event) => setReagent(event.target.value)}>
          {chemicalOptions.map((option) => (
            <option key={option} value={option}>
              {t(`items.${reagentLabel(option, option)}`, { defaultValue: REAGENTS[option]?.label ?? option })}
            </option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block text-sm font-medium text-[#172554]">
          <span className="mb-1 block">
            {t('actions.amount')} ({unit})
          </span>
          <input
            type="number"
            className={inputClass}
            min={0.1}
            step={phase === 'liquid' ? 5 : 0.5}
            value={amount}
            onChange={(event) => {
              const parsed = Number(event.target.value)
              if (Number.isFinite(parsed)) setAmount(parsed)
            }}
          />
        </label>
        <label className="block text-sm font-medium text-[#172554]">
          <span className="mb-1 block">{t('actions.target')}</span>
          <select className={inputClass} value={targetId} onChange={(event) => setTargetId(event.target.value)}>
            {vessels.map((vessel) => (
              <option key={vessel.id} value={vessel.id}>
                {nameOf(vessel)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <button
        type="button"
        className={`${buttonClass} w-full border-[#93b4f3] bg-[#dce9ff]`}
        disabled={Boolean(pour) || Boolean(pourReason)}
        onClick={() => pourIntoVessel(targetId, reagent, amount)}
      >
        {t('actions.pour')}
      </button>

      {pourReason && (
        <p className="text-[11px] font-medium text-[#b45309]">{pourReason}</p>
      )}

      {pour && (
        <p className="rounded-md bg-[#e8f0ff] px-2 py-1 text-[11px] font-semibold text-[#1d4ed8]">
          {t('actions.pouring', { amount: pour.amount.toFixed(1), unit: pour.phase === 'liquid' ? 'ml' : 'g', name: pour.label })}
        </p>
      )}
      {lastAddition && (
        <p className="text-[11px] text-[#2f6b45]">
          {t('actions.added', { amount: lastAddition.amount.toFixed(1), unit: lastAddition.unit, name: lastAddition.label, target: lastAddition.targetLabel })}
        </p>
      )}

      {selectedVessel && selectedContents !== 'none' && REAGENTS[selectedContents] && (
        <button
          type="button"
          className={`${buttonClass} w-full`}
          disabled={Boolean(pour) || Boolean(contentsReason)}
          onClick={() => pourSelectedIntoVessel(selectedVessel.id, targetId || vessels[0].id)}
        >
          {t('actions.pourContents')}
        </button>
      )}
      {selectedVessel && selectedContents !== 'none' && REAGENTS[selectedContents] && contentsReason && (
        <p className="text-[11px] font-medium text-[#b45309]">{contentsReason}</p>
      )}

      {burner && (
        <div className="space-y-2 border-t border-[#d5e3fb] pt-3">
          <button type="button" className={`${buttonClass} w-full`} onClick={() => toggleBurner(burner.id)}>
            {burner.props.flame === true ? t('actions.extinguish') : t('actions.ignite')}
          </button>

          <label className="block text-sm font-medium text-[#172554]">
            <span className="mb-1 flex items-center justify-between">
              <span>{t('actions.intensity')}</span>
              <span className="text-[11px] font-normal">
                {typeof burner.props.flameIntensity === 'number' ? burner.props.flameIntensity.toFixed(1) : '1.0'}x
              </span>
            </span>
            <input
              type="range"
              className="w-full accent-[#f97316]"
              min={0.2}
              max={2}
              step={0.1}
              value={typeof burner.props.flameIntensity === 'number' ? burner.props.flameIntensity : 1}
              onChange={(event) => updateItemProp(burner.id, 'flameIntensity', Number(event.target.value))}
            />
          </label>

          <div className="flex items-center gap-2">
            <select
              className={inputClass}
              value={burnerTargetId}
              onChange={(event) => setBurnerTargetId(event.target.value)}
              aria-label={t('actions.target')}
            >
              {vessels.map((vessel) => (
                <option key={vessel.id} value={vessel.id}>
                  {nameOf(vessel)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={buttonClass}
              disabled={!burnerTargetId}
              onClick={() => placeUnderBeaker(burner.id, burnerTargetId)}
            >
              {t('actions.placeUnder')}
            </button>
          </div>
        </div>
      )}

      {item && (
        <div className="border-t border-[#d5e3fb] pt-3">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#7186a8]">{t('actions.position')}</p>
          <div className="grid grid-cols-3 gap-1">
            <span />
            <button type="button" className={buttonClass} onClick={() => nudgeItem(item.id, 0, -NUDGE)}>
              ↑
            </button>
            <span />
            <button type="button" className={buttonClass} onClick={() => nudgeItem(item.id, -NUDGE, 0)}>
              ←
            </button>
            <button type="button" className={buttonClass} onClick={() => updateItemRotation(item.id, item.rotation - 15)}>
              ↺
            </button>
            <button type="button" className={buttonClass} onClick={() => nudgeItem(item.id, NUDGE, 0)}>
              →
            </button>
            <span />
            <button type="button" className={buttonClass} onClick={() => nudgeItem(item.id, 0, NUDGE)}>
              ↓
            </button>
            <button type="button" className={buttonClass} onClick={() => updateItemRotation(item.id, item.rotation + 15)}>
              ↻
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
