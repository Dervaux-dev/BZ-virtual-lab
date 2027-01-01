import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../../lib/api'
import { useExperiment } from '../../store/experiment'
import { useSession } from '../../store/session'
import type { Connection, Item } from '../../lib/types'

type GuidanceTone = 'info' | 'warning' | 'success' | 'tip'

interface GuidanceMessage {
  id: string
  tone: GuidanceTone
  text: string
  autoDismiss?: number
}

const DISMISSED_KEY = 'bz.coach-dismissed'

function readDismissed(): Set<string> {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY)
    if (!raw) return new Set()
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? new Set(parsed.filter((id): id is string => typeof id === 'string')) : new Set()
  } catch {
    return new Set()
  }
}

function persistDismissed(ids: Set<string>): void {
  try {
    localStorage.setItem(DISMISSED_KEY, JSON.stringify([...ids]))
  } catch {
    // Storage unavailable; dismissal just won't persist across reloads.
  }
}

const TONE_STYLES: Record<GuidanceTone, string> = {
  warning: 'bg-[#fdecec] border-[#f0c9c9] text-[#a12d2d]',
  success: 'bg-[#e8f7ee] border-[#c7e9d8] text-[#1f7a45]',
  tip: 'bg-[#eef2ff] border-[#c7d2fe] text-[#3730a3]',
  info: 'bg-[#f4f5ff] border-[#e1e4fb] text-[#172554]',
}

const TONE_DOT: Record<GuidanceTone, string> = {
  warning: 'bg-[#d64545]',
  success: 'bg-[#2f9e5f]',
  tip: 'bg-[#6268d9]',
  info: 'bg-[#4c559b]',
}

function hasType(items: Item[], predicate: (typeId: string) => boolean): boolean {
  return items.some((item) => predicate(item.typeId))
}

/**
 * Turns the current bench state into short, rule-based coaching hints.
 * No network or vision call is made - it simply reacts to what the student
 * has placed, connected, poured and run in the simulation.
 */
function buildGuidance(
  t: (key: string, options?: Record<string, unknown>) => string,
  subject: string,
  items: Item[],
  connections: Connection[],
  lastAddition: { label: string; targetLabel: string; at: string } | null,
  runState: string,
): GuidanceMessage[] {
  const messages: GuidanceMessage[] = []

  const hasAcid = hasType(
    items,
    (typeId) => typeId.includes('acid') || typeId.includes('hydrochloric'),
  )
  const hasBase = hasType(
    items,
    (typeId) => typeId.includes('hydroxide') || typeId.includes('sodium'),
  )
  const hasBeaker = hasType(items, (typeId) => typeId === 'beaker')
  const hasFlask = hasType(items, (typeId) => typeId === 'flask')
  const hasPendulum = hasType(items, (typeId) => typeId === 'pendulum')
  const hasSpring = hasType(items, (typeId) => typeId === 'spring')
  const hasBalance = hasType(items, (typeId) => typeId === 'balance')
  const hasMicroscope = hasType(items, (typeId) => typeId === 'microscope')

  if (items.length === 0) {
    messages.push({
      id: 'coach.start',
      tone: 'tip',
      text: t('coach.start'),
      autoDismiss: 6000,
    })
  }

  if (subject === 'chemistry') {
    if (hasAcid && !hasBeaker && !hasFlask) {
      messages.push({
        id: 'coach.acid-container',
        tone: 'warning',
        text: t('coach.acidContainer'),
        autoDismiss: 7000,
      })
    }
    if (hasAcid && hasBase) {
      messages.push({
        id: 'coach.acid-base',
        tone: 'info',
        text: t('coach.acidBase'),
        autoDismiss: 7000,
      })
    }
    if (hasBeaker && !hasAcid && !hasBase) {
      messages.push({
        id: 'coach.beaker-empty',
        tone: 'tip',
        text: t('coach.beakerEmpty'),
        autoDismiss: 6000,
      })
    }
  }

  if (subject === 'physics') {
    if (hasPendulum && connections.length === 0) {
      messages.push({
        id: 'coach.pendulum-stand',
        tone: 'tip',
        text: t('coach.pendulumStand'),
        autoDismiss: 7000,
      })
    }
    if (hasSpring && !hasBalance) {
      messages.push({
        id: 'coach.spring-mass',
        tone: 'tip',
        text: t('coach.springMass'),
        autoDismiss: 7000,
      })
    }
  }

  if (subject === 'biology') {
    if (hasMicroscope && items.length === 1) {
      messages.push({
        id: 'coach.microscope-sample',
        tone: 'tip',
        text: t('coach.microscopeSample'),
        autoDismiss: 7000,
      })
    }
  }

  if (lastAddition) {
    messages.push({
      id: `coach.pour-${lastAddition.at}`,
      tone: 'info',
      text: t('coach.added', {
        item: lastAddition.label,
        target: lastAddition.targetLabel,
      }),
      autoDismiss: 8000,
    })
  }

  if (connections.length > 0 && items.length >= 2) {
    messages.push({
      id: 'coach.connected',
      tone: 'success',
      text: t('coach.connected'),
      autoDismiss: 5000,
    })
  }

  if (runState === 'completed') {
    messages.push({
      id: 'coach.run-completed',
      tone: 'success',
      text: t('coach.completed'),
      autoDismiss: 9000,
    })
  } else if (runState === 'failed') {
    messages.push({
      id: 'coach.run-failed',
      tone: 'warning',
      text: t('coach.failed'),
      autoDismiss: 8000,
    })
  }

  return messages
}

interface GuidanceCardProps {
  message: GuidanceMessage
  onDismiss(id: string): void
  dismissLabel: string
}

function GuidanceCard({ message, onDismiss, dismissLabel }: GuidanceCardProps) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!message.autoDismiss) return
    timerRef.current = setTimeout(() => onDismiss(message.id), message.autoDismiss)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [message.autoDismiss, message.id, onDismiss])

  return (
    <div className={`rounded-lg border p-3 text-xs shadow-sm ${TONE_STYLES[message.tone]}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="flex items-start gap-2 font-semibold leading-snug">
          <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${TONE_DOT[message.tone]}`} />
          {message.text}
        </span>
        <button
          type="button"
          onClick={() => onDismiss(message.id)}
          className="rounded p-0.5 opacity-60 hover:opacity-100"
          aria-label={dismissLabel}
        >
          ✕
        </button>
      </div>
    </div>
  )
}

export function AIGuidance() {
  const { t } = useTranslation()
  const role = useSession((state) => state.user?.role)
  const isGuest = useSession((state) => state.isGuest)

  const items = useExperiment((state) => state.items)
  const connections = useExperiment((state) => state.connections)
  const subject = useExperiment((state) => state.subject)
  const runState = useExperiment((state) => state.runState)
  const lastAddition = useExperiment((state) => state.lastAddition)

  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => readDismissed())
  // AI coaching is a paid feature: it is only shown when the student's access
  // comes from a paid subscription or a school-paid plan, never on a free trial.
  const [paidAccess, setPaidAccess] = useState(false)

  useEffect(() => {
    if (role !== 'student' || isGuest) return
    let active = true
    void api
      .getBillingStatus()
      .then((status) => {
        if (!active) return
        setPaidAccess(
          status.hasAccess && (status.method === 'subscription' || status.method === 'school'),
        )
      })
      .catch(() => {
        // Offline or server error: the paid feature stays hidden.
      })
    return () => {
      active = false
    }
  }, [role, isGuest])

  // The coach only speaks to signed-in, paying students, never guests or staff.
  const show = role === 'student' && !isGuest && paidAccess

  const messages = useMemo(() => {
    if (!show) return []
    return buildGuidance(t, subject, items, connections, lastAddition, runState).filter(
      (message) => !dismissedIds.has(message.id),
    )
  }, [show, t, subject, items, connections, lastAddition, runState, dismissedIds])

  const dismiss = (id: string): void => {
    setDismissedIds((previous) => {
      const next = new Set(previous)
      next.add(id)
      persistDismissed(next)
      return next
    })
  }

  if (!show || messages.length === 0) return null

  return (
    <aside
      className="pointer-events-none fixed left-1/2 bottom-6 z-50 w-[22rem] max-w-[92%] -translate-x-1/2 space-y-2"
      aria-live="polite"
    >
      {messages.slice(0, 3).map((message) => (
        <div key={message.id} className="pointer-events-auto">
          <GuidanceCard message={message} onDismiss={dismiss} dismissLabel={t('coach.dismiss')} />
        </div>
      ))}
    </aside>
  )
}
