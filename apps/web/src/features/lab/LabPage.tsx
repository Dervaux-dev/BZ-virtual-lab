import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import type { Subject } from '../../lib/types'
import { api } from '../../lib/api'
import { readDraft, saveDraft } from '../../lib/draft'
import { useCatalog } from '../../store/catalog'
import { useExperiment } from '../../store/experiment'
import { useSession } from '../../store/session'
import { LabWorkspace } from './LabWorkspace'
import { Toolbar } from './Toolbar'
import { AIGuidance } from './AIGuidance'
import { LabAssistant } from './LabAssistant'

function asSubject(value: string | undefined): Subject | null {
  return value === 'chemistry' || value === 'biology' || value === 'physics' ? value : null
}

const DRAFT_DEBOUNCE_MS = 400

function loadStarterBench(subject: Subject, t: (key: string) => string): void {
  const state = useExperiment.getState()
  if (subject === 'chemistry') {
    state.loadNeutralisationDemo(t('actions.neutralisationDemoName'))
    return
  }

  const types = useCatalog.getState().itemsBySubject[subject] ?? []
  const place = (typeId: string, position: { x: number; y: number }, label: string): string | null => {
    const type = types.find((entry) => entry.id === typeId)
    if (!type) return null
    useExperiment.getState().addItem(type, position)
    const item = useExperiment.getState().items.at(-1)
    if (!item) return null
    useExperiment.getState().updateItemLabel(item.id, label)
    return item.id
  }

  if (subject === 'biology') {
    state.setName(t('workspace.biologyTitle'))
    place('microscope', { x: 255, y: 210 }, t('items.microscope'))
    place('glass-slide', { x: 405, y: 220 }, t('items.glassSlide'))
    place('petri-dish', { x: 525, y: 260 }, t('items.petriDish'))
    place('micropipette', { x: 385, y: 350 }, t('items.micropipette'))
    place('test-tube-rack', { x: 560, y: 360 }, t('items.testTubeRack'))
    return
  }

  state.setName(t('workspace.circuitTitle'))
  const battery = place('battery', { x: 140, y: 220 }, t('items.battery'))
  const resistor = place('resistor', { x: 315, y: 190 }, t('items.resistor'))
  const bulb = place('bulb', { x: 500, y: 220 }, t('items.bulb'))
  const switchItem = place('switch', { x: 315, y: 335 }, t('items.switch'))
  if (battery && resistor && bulb && switchItem) {
    useExperiment.getState().updateItemProp(switchItem, 'closed', true)
    const connect = useExperiment.getState().addConnection
    connect({ itemId: battery, portId: '+' }, { itemId: resistor, portId: 'left' })
    connect({ itemId: resistor, portId: 'right' }, { itemId: bulb, portId: 'left' })
    connect({ itemId: bulb, portId: 'right' }, { itemId: switchItem, portId: 'right' })
    connect({ itemId: switchItem, portId: 'left' }, { itemId: battery, portId: '-' })
  }
}

export function LabPage() {
  const { t } = useTranslation()
  const params = useParams()
  const subject = asSubject(params.subject)
  const navigate = useNavigate()

  const loadSubject = useCatalog((state) => state.loadSubject)
  const selectedId = useExperiment((state) => state.selectedId)
  const removeItem = useExperiment((state) => state.removeItem)
  const runState = useExperiment((state) => state.runState)
  const experimentName = useExperiment((state) => state.name)
  const role = useSession((state) => state.user?.role)
  const isGuest = useSession((state) => state.isGuest)
  const recordedRunRef = useRef(false)

  // Let the server know a signed-in student completed a lab run, so teachers
  // can see progress and submitted tasks are backed by real bench work.
  useEffect(() => {
    if (runState !== 'completed') {
      recordedRunRef.current = false
      return
    }
    if (recordedRunRef.current || role !== 'student' || isGuest || !subject) return
    recordedRunRef.current = true
    void api
      .recordLabRun({ subject, experimentName: experimentName.trim() || subject })
      .catch(() => undefined)
  }, [runState, role, isGuest, subject, experimentName])

  useEffect(() => {
    if (!subject) {
      navigate('/subjects', { replace: true })
      return
    }
    void loadSubject(subject)
    const state = useExperiment.getState()
    const empty = state.items.length === 0 && state.connections.length === 0
    if (state.subject !== subject || empty) {
      // A local draft from a previous visit (possibly while offline) wins
      // over starting blank, so reloads and subject switches never lose
      // bench work that has not been saved to the server.
      const draft = readDraft(subject)
      if (draft && draft.items.length > 0) {
        state.loadDraft(draft)
      } else if (state.subject !== subject || !draft) {
        state.newExperiment(subject)
        loadStarterBench(subject, t)
      }
    }
  }, [subject, loadSubject, navigate, t])

  // Keep a local draft of the bench so an offline reload restores it.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    const write = (): void => {
      const state = useExperiment.getState()
      saveDraft({
        subject: state.subject,
        id: state.id,
        name: state.name,
        items: state.items,
        connections: state.connections,
        at: Date.now(),
      })
    }
    const schedule = (): void => {
      if (timer !== null) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = null
        write()
      }, DRAFT_DEBOUNCE_MS)
    }
    const flush = (): void => {
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
      write()
    }
    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden') flush()
    }
    const unsubscribe = useExperiment.subscribe(schedule)
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      unsubscribe()
      if (timer !== null) clearTimeout(timer)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (selectedId) removeItem(selectedId)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedId, removeItem])

  if (!subject) return null

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden bg-slate-100">
      <Toolbar subject={subject} />
      <LabWorkspace subject={subject} />
      <AIGuidance />
      <LabAssistant subject={subject} />
    </div>
  )
}
