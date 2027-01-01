import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Subject } from '../../../lib/types'
import {
  COURSE_META,
  LAB_CONTROLS,
  OBJECT_INFO,
  SUBJECT_ORDER,
  type LabControlId,
  type Objective,
  type SceneEffect,
  type UseContext,
} from './courseData'
import type { LabSceneHandle } from './labGameScene'
import { LabGameCanvas } from './LabGameCanvas'
import { ChemistryReadout, ControlIcon, HelpOverlay, PhysicsReadout, SpecimenLens } from './LabGameWidgets'
import { useExploration } from '../../../store/exploration'

type Tone = 'info' | 'success' | 'warn'

interface ToastState {
  text: string
  tone: Tone
  key: number
}

interface StepDef {
  title: string
  body: string
  control?: LabControlId
  done: boolean
}

const MOVABLE: Record<Subject, string[]> = {
  chemistry: ['hcl', 'beaker', 'flask'],
  biology: ['slide', 'petri', 'leaf'],
  physics: ['switch'],
}

const PRIMARY_CONTROLS = LAB_CONTROLS.filter((control) => control.tone === 'primary')
const UTILITY_CONTROLS = LAB_CONTROLS.filter((control) => control.tone === 'utility')
const KEY_MAP: Record<string, LabControlId> = {
  r: 'reach',
  g: 'grab',
  m: 'move',
  t: 'rotate',
  u: 'use',
  e: 'release',
  h: 'resetHands',
  b: 'resetBench',
}

export function LabGamePage() {
  const params = useParams()
  const navigate = useNavigate()
  const raw = (params.subject ?? '').toLowerCase()
  const subject = SUBJECT_ORDER.find((entry) => entry === raw)

  useEffect(() => {
    if (!subject) navigate('/subjects', { replace: true })
  }, [subject, navigate])

  if (!subject) return null
  return (
    <LabGame
      key={subject}
      subject={subject}
      onBack={() => navigate('/subjects')}
      onSwitch={(next) => navigate(`/lab/${next}`)}
    />
  )
}

function LabGame({ subject, onBack, onSwitch }: { subject: Subject; onBack: () => void; onSwitch: (next: Subject) => void }) {
  const meta = COURSE_META[subject]
  const sceneRef = useRef<LabSceneHandle | null>(null)
  const movable = MOVABLE[subject]

  /* ------------------------------ ui state ------------------------------ */
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(meta.missionTargetId)
  const [heldId, setHeldId] = useState<string | null>(null)
  const [overTarget, setOverTarget] = useState(false)
  const [carryMode, setCarryMode] = useState(false)
  const [busy, setBusy] = useState<LabControlId | null>(null)
  const [activeControl, setActiveControl] = useState<LabControlId | null>(null)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [mobilePanel, setMobilePanel] = useState<'mission' | 'controls' | null>(null)
  const [playMode, setPlayMode] = useState<'mission' | 'free'>('mission')

  /* -------------------------- experiment state -------------------------- */
  const [indicator, setIndicator] = useState<'phenolphthalein' | 'bromothymol'>('phenolphthalein')
  const [neutralised, setNeutralised] = useState(false)
  const [burnerOn, setBurnerOn] = useState(false)

  const [lampOn, setLampOn] = useState(false)
  const [objective, setObjective] = useState<Objective>('10x')
  const [focus, setFocus] = useState(30)
  const [focused, setFocused] = useState(false)
  const [slidePlaced, setSlidePlaced] = useState(false)

  const [voltage, setVoltage] = useState(6)
  const [resistance, setResistance] = useState(10)
  const [powerOn, setPowerOn] = useState(false)
  const [switchInstalled, setSwitchInstalled] = useState(false)
  const [switchClosed, setSwitchClosed] = useState(false)

  /* ------------------------------ helpers ------------------------------- */
  const toastTimer = useRef<number | null>(null)
  const flashTimer = useRef<number | null>(null)

  const showToast = useCallback((text: string, tone: Tone = 'info') => {
    setToast({ text, tone, key: Date.now() })
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 4600)
  }, [])

  const flashActive = useCallback((control: LabControlId, fallback: LabControlId | null, ms = 1700) => {
    setActiveControl(control)
    if (flashTimer.current) window.clearTimeout(flashTimer.current)
    flashTimer.current = window.setTimeout(() => {
      setActiveControl((current) => (current === control ? fallback : current))
    }, ms)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
    }
  }, [])

  /* ------------------------------ callbacks ----------------------------- */
  const handleHandle = useCallback((handle: LabSceneHandle | null) => {
    sceneRef.current = handle
  }, [])
  const handleSelect = useCallback((id: string | null) => setSelectedId(id), [])
  const handleOverTarget = useCallback((over: boolean) => setOverTarget(over), [])
  const handleReady = useCallback(() => setReady(true), [])
  const handleError = useCallback((message: string) => setError(message), [])

  /* --------------------------- sync with scene -------------------------- */
  useEffect(() => {
    if (subject !== 'chemistry') return
    sceneRef.current?.api.setIndicator(indicator)
  }, [subject, indicator, ready])

  useEffect(() => {
    if (subject !== 'chemistry') return
    sceneRef.current?.api.setBurner(burnerOn)
  }, [subject, burnerOn, ready])

  useEffect(() => {
    if (subject !== 'biology') return
    sceneRef.current?.api.setMicroscope({ lamp: lampOn, objective, focus, slidePlaced })
  }, [subject, lampOn, objective, focus, slidePlaced, ready])

  useEffect(() => {
    if (subject !== 'physics') return
    sceneRef.current?.api.setPhysics({
      voltage,
      resistance,
      power: powerOn,
      installed: switchInstalled,
      closed: switchClosed,
    })
  }, [subject, voltage, resistance, powerOn, switchInstalled, switchClosed, ready])

  /* -------------------------- derived mission --------------------------- */
  const steps: StepDef[] = (() => {
    if (subject === 'chemistry') {
      return [
        {
          title: 'Select the HCl bottle',
          body: 'Click the amber bottle on the left, or pick it below.',
          done: selectedId === 'hcl' || neutralised,
        },
        {
          title: 'Reach & Grab the bottle',
          body: 'Bring your hands to it, then close your fingers around it.',
          control: 'grab',
          done: heldId === 'hcl' || neutralised,
        },
        {
          title: 'Carry it over the NaOH beaker',
          body: 'Press Move, guide the bottle over the glowing ring.',
          control: 'move',
          done: (overTarget && heldId === 'hcl') || neutralised,
        },
        {
          title: 'Pour the acid with Use',
          body: 'Press Use to tip the bottle and neutralise the solution.',
          control: 'use',
          done: neutralised,
        },
      ]
    }
    if (subject === 'biology') {
      return [
        {
          title: 'Select & Grab the glass slide',
          body: 'Click the slide on the right, then press Grab.',
          control: 'grab',
          done: heldId === 'slide' || slidePlaced,
        },
        {
          title: 'Mount it on the stage',
          body: 'Carry it over the glowing ring and press Release.',
          control: 'release',
          done: slidePlaced,
        },
        {
          title: 'Lamp on + 40× objective',
          body: 'Use the Lab controls to switch on the lamp and turn to 40×.',
          done: lampOn && objective === '40x',
        },
        {
          title: 'Focus with Use',
          body: 'Press Use on the microscope to autofocus the onion cells.',
          control: 'use',
          done: slidePlaced && lampOn && objective === '40x' && focused,
        },
      ]
    }
    return [
      {
        title: 'Grab the loose switch',
        body: 'Click the switch on the left side of the board, then Grab.',
        control: 'grab',
        done: heldId === 'switch' || switchInstalled,
      },
      {
        title: 'Snap it into the switch bay',
        body: 'Press Move, carry it over the glowing ring, then Release.',
        control: 'release',
        done: switchInstalled,
      },
      {
        title: 'Close the switch',
        body: 'Press Use on the switch to close the gap.',
        control: 'use',
        done: switchInstalled && switchClosed,
      },
      {
        title: 'Power on & read the current',
        body: 'Switch the power supply on (Use or Lab controls) to light the bulb.',
        control: 'use',
        done: switchInstalled && switchClosed && powerOn,
      },
    ]
  })()

  const currentStep = steps.find((step) => !step.done)
  const completed = !currentStep
  const selectedInfo = selectedId ? OBJECT_INFO[subject][selectedId] : undefined
  const heldInfo = heldId ? OBJECT_INFO[subject][heldId] : undefined
  const focusFallback = heldId ? 'grab' : null

  /* ------------------------- exploration journey ------------------------ */
  const markCompleted = useExploration((state) => state.markCompleted)
  const explored = useExploration((state) => state.completed)
  const completionCounted = useRef(false)
  const nextSubject =
    SUBJECT_ORDER.find((entry) => entry !== subject && !explored[entry]) ??
    SUBJECT_ORDER[(SUBJECT_ORDER.indexOf(subject) + 1) % SUBJECT_ORDER.length]

  useEffect(() => {
    if (!completed) {
      completionCounted.current = false
      return
    }
    if (completionCounted.current) return
    completionCounted.current = true
    markCompleted(subject)
  }, [completed, markCompleted, subject])

  /* ----------------------------- effect apply --------------------------- */
  const applyEffect = (effect: SceneEffect): void => {
    switch (effect.type) {
      case 'pour':
        setNeutralised(true)
        break
      case 'toggleBurner':
        setBurnerOn(effect.on)
        break
      case 'slidePlaced':
        setSlidePlaced(true)
        setFocused(false)
        break
      case 'focused':
        setFocus(50)
        setFocused(true)
        break
      case 'switchInstalled':
        setSwitchInstalled(true)
        setSwitchClosed(false)
        break
      case 'switchToggled':
        setSwitchClosed(effect.closed)
        break
      case 'powerToggled':
        setPowerOn(effect.on)
        break
    }
  }

  /* ---------------------------- control runner -------------------------- */
  const runControl = async (control: LabControlId): Promise<void> => {
    const handle = sceneRef.current
    if (!handle) return
    const api = handle.api

    if (control === 'resetBench') {
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
      api.resetBench()
      setHeldId(null)
      setCarryMode(false)
      setOverTarget(false)
      setSelectedId(meta.missionTargetId)
      setIndicator('phenolphthalein')
      setNeutralised(false)
      setBurnerOn(false)
      setLampOn(false)
      setObjective('10x')
      setFocus(30)
      setFocused(false)
      setSlidePlaced(false)
      setVoltage(6)
      setResistance(10)
      setPowerOn(false)
      setSwitchInstalled(false)
      setSwitchClosed(false)
      flashActive('resetBench', null, 1400)
      showToast('Bench reset — the starting experiment is restored.', 'info')
      return
    }

    if (busy) return

    if (control === 'resetHands') {
      if (carryMode) {
        api.setCarryMode(false)
        setCarryMode(false)
      }
      api.resetHands()
      flashActive('resetHands', null, 1300)
      showToast(heldId ? 'Hands relaxed in a neutral hold — the object stays in your grip.' : 'Hands returned to rest above the bench.', 'info')
      return
    }

    if (control === 'move') {
      if (!heldId) {
        showToast('Nothing is held yet. Select an object, press Reach and Grab, then use Move to carry it.', 'warn')
        return
      }
      const next = !carryMode
      api.setCarryMode(next)
      setCarryMode(next)
      if (next) {
        if (flashTimer.current) window.clearTimeout(flashTimer.current)
        setActiveControl('move')
        showToast('Carrying — move your pointer across the bench. Press Move again to pause carrying.', 'info')
      } else {
        flashActive('grab', 'grab', 700)
        showToast('Carry paused — the object stays in your hand. Press Move to carry it again.', 'info')
      }
      return
    }

    if (control === 'reach') {
      if (!selectedId) {
        showToast('Nothing is selected. Click a piece of equipment on the bench first.', 'warn')
        return
      }
      setBusy('reach')
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
      setActiveControl('reach')
      try {
        await api.reach(selectedId)
        showToast(`Hands reached the ${OBJECT_INFO[subject][selectedId]?.name ?? 'equipment'}. Press Grab to hold it.`, 'info')
        flashActive('reach', heldId ? 'grab' : null, 900)
      } finally {
        setBusy(null)
      }
      return
    }

    if (control === 'grab') {
      if (heldId) {
        showToast(`Already holding the ${heldInfo?.name ?? 'object'} — press Release to set it down first.`, 'warn')
        return
      }
      if (!selectedId) {
        showToast('Select a piece of equipment on the bench first.', 'warn')
        return
      }
      const info = OBJECT_INFO[subject][selectedId]
      if (!movable.includes(selectedId)) {
        const hint =
          subject === 'chemistry' && selectedId === 'burner'
            ? 'It stays on the bench — press Use to light or extinguish it.'
            : subject === 'biology' && selectedId === 'microscope'
              ? 'It is fixed to the bench — use the Lab controls and press Use to focus it.'
              : 'Only movable items can be picked up — use the Lab controls to operate this one.'
        showToast(`${info?.name ?? 'That item'} cannot be picked up. ${hint}`, 'warn')
        return
      }
      const wasSlidePlaced = slidePlaced
      const wasSwitchInstalled = switchInstalled
      setBusy('grab')
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
      setActiveControl('grab')
      try {
        await api.grab(selectedId)
        setHeldId(selectedId)
        if (selectedId === 'slide' && wasSlidePlaced) {
          setSlidePlaced(false)
          setFocused(false)
        }
        if (selectedId === 'switch' && wasSwitchInstalled) {
          setSwitchInstalled(false)
          setSwitchClosed(false)
        }
        if (carryMode) {
          api.setCarryMode(false)
          setCarryMode(false)
        }
        flashActive('grab', 'grab', 1500)
        if (selectedId === 'switch' && wasSwitchInstalled) {
          showToast('Switch lifted out of the bay — the circuit is open.', 'info')
        } else {
          showToast(`Picked up the ${info?.name ?? 'object'}. Press Move to carry it, or Release to set it down.`, 'success')
        }
      } finally {
        setBusy(null)
      }
      return
    }

    if (control === 'rotate') {
      if (!selectedId) {
        showToast('Select an object first — Rotate turns the object in your hands.', 'warn')
        return
      }
      if (!heldId && !movable.includes(selectedId)) {
        showToast('Rotate works on movable equipment that you can hold.', 'warn')
        return
      }
      setBusy('rotate')
      try {
        await api.rotate(selectedId)
        flashActive('rotate', focusFallback, 1400)
        showToast(`Turned the ${OBJECT_INFO[subject][selectedId]?.name ?? 'object'} by 45° for a better look.`, 'info')
      } finally {
        setBusy(null)
      }
      return
    }

    if (control === 'use') {
      if (carryMode) {
        api.setCarryMode(false)
        setCarryMode(false)
      }
      const context: UseContext = {
        neutralised,
        burnerOn,
        slidePlaced,
        focused,
        lampOn,
        objective,
        switchInstalled,
        switchClosed,
        powerOn,
        voltage,
        resistance,
      }
      setBusy('use')
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
      setActiveControl('use')
      try {
        const result = await api.use(selectedId, heldId, context)
        if (result.effect) applyEffect(result.effect)
        const fallback = result.effect ? (result.effect.type === 'slidePlaced' || result.effect.type === 'switchInstalled' ? null : focusFallback) : focusFallback
        flashActive('use', fallback, 1700)
        showToast(
          result.message,
          result.tone ?? (result.ok ? 'success' : 'info'),
        )
      } finally {
        setBusy(null)
      }
      return
    }

    if (control === 'release') {
      if (!heldId) {
        showToast('Nothing is being held. Grab an object first, then Release it.', 'warn')
        return
      }
      const id = heldId
      if (carryMode) {
        api.setCarryMode(false)
        setCarryMode(false)
      }
      setBusy('release')
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
      setActiveControl('release')
      try {
        const result = await api.release(id, null)
        setHeldId(null)
        if (result.effect) applyEffect(result.effect)
        flashActive('release', null, 1200)
        if (result.onTarget) {
          showToast(
            subject === 'biology'
              ? 'Slide mounted on the stage. Switch on the lamp, choose 40×, then press Use to focus.'
              : 'Switch snapped into the bay. Press Use on it to close the circuit.',
            'success',
          )
        } else {
          showToast(`${OBJECT_INFO[subject][id]?.name ?? 'Object'} placed safely on the bench.`, 'info')
        }
      } finally {
        setBusy(null)
      }
      return
    }
  }

  const controlRef = useRef(runControl)
  controlRef.current = runControl

  /* ---------------------------- keyboard keys --------------------------- */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      // Ignore shortcuts while typing in a text field, but keep them working for
      // sliders and buttons so students can drag a slider and press M / U right away.
      const typing =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          (target.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes((target as HTMLInputElement).type)))
      if (typing) {
        return
      }
      if (event.key === 'Escape') {
        setHelpOpen(false)
        setMobilePanel(null)
        return
      }
      if (event.key === '?') {
        setHelpOpen((open) => !open)
        return
      }
      const control = KEY_MAP[event.key.toLowerCase()]
      if (!control) return
      event.preventDefault()
      void controlRef.current(control)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  /* ------------------------------ selection ----------------------------- */
  const selectChip = (id: string): void => {
    if (busy || heldId) {
      if (heldId) showToast('Release the object you are holding before selecting something else.', 'info')
      return
    }
    sceneRef.current?.api.select(id)
    setSelectedId(id)
  }

  const toggleControl = (id: LabControlId): void => {
    if (busy) return
    void runControl(id)
  }

  /* ------------------------------- coaching ----------------------------- */
  const heldName = heldInfo?.name ?? 'object'
  const coachText = completed
    ? `${meta.resultTitle}! ${meta.resultSummary}. Try ${COURSE_META[nextSubject].courseShort} next or press Reset Bench to repeat.`
    : busy === 'reach'
      ? `Reaching for the ${selectedInfo?.name ?? 'equipment'}…`
      : busy === 'grab'
        ? 'Closing your fingers around the object…'
        : busy === 'release'
          ? 'Opening fingers and placing the object…'
          : busy === 'rotate'
            ? 'Turning the object carefully…'
            : busy === 'use'
              ? subject === 'chemistry' && heldId === 'hcl'
                ? 'Pouring the acid into the beaker…'
                : 'Operating the equipment…'
              : carryMode
                ? `Carrying the ${heldName} — move your pointer, then press Release to put it down.`
                : heldId
                  ? `Holding the ${heldName}. Press Move to carry it, or Use / Release.`
                  : currentStep
                    ? `${currentStep.title} — ${currentStep.body}`
                    : meta.experimentSubtitle

  const rootStyle = {
    '--lg-accent': meta.accent,
    '--lg-accent-bright': meta.accentBright,
    '--lg-accent-rgb': meta.accentRgb,
    '--lg-accent-soft': meta.accentSoft,
  } as CSSProperties

  /* --------------------------------- render ------------------------------ */
  return (
    <div className="lg-root" style={rootStyle}>
      <LabGameCanvas
        subject={subject}
        onHandle={handleHandle}
        onSelect={handleSelect}
        onOverTarget={handleOverTarget}
        onReady={handleReady}
        onError={handleError}
      />
      <div className="lg-vignette" aria-hidden="true" />

      {/* ------------------------------ top bar ---------------------------- */}
      <header className="lg-top">
        <div className="lg-top-left">
          <button type="button" className="lg-back" onClick={onBack} title="Back to subjects">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            <span>Subjects</span>
          </button>
          <div className="lg-title">
            <span className="lg-eyebrow">{meta.courseLabel}</span>
            <h1>{meta.experimentTitle}</h1>
          </div>
        </div>

        <nav className="lg-switcher" aria-label="Switch course">
          {SUBJECT_ORDER.map((entry) => (
            <button
              key={entry}
              type="button"
              className={`lg-switch ${entry === subject ? 'is-active' : ''}`}
              style={entry === subject ? undefined : ({ '--pill': COURSE_META[entry].accent } as CSSProperties)}
              onClick={() => {
                if (entry !== subject) onSwitch(entry)
              }}
            >
              <span className="lg-switch-dot" style={{ background: COURSE_META[entry].accent }} />
              {COURSE_META[entry].courseShort}
            </button>
          ))}
        </nav>

        <div className="lg-top-right">
          <button type="button" className="lg-help-btn" aria-pressed={playMode === 'free'} onClick={() => setPlayMode((mode) => mode === 'mission' ? 'free' : 'mission')}>
            {playMode === 'mission' ? 'Free play' : 'Guided mission'}
          </button>
          <span className={`lg-status-pill ${completed ? 'is-done' : ''}`}>
            <span className="lg-status-dot" />
            {completed ? 'Mission complete' : ready ? 'Bench live' : 'Loading'}
          </span>
          <button type="button" className="lg-help-btn" onClick={() => setHelpOpen(true)} title="How to play (?)">
            <span className="lg-help-q">?</span>
            <span>How to play</span>
          </button>
        </div>
      </header>

      {/* ------------------------------ mobile tabs ------------------------ */}
      <div className="lg-mobile-tabs">
        <button
          type="button"
          className={mobilePanel === 'mission' ? 'is-active' : ''}
          onClick={() => setMobilePanel((panel) => (panel === 'mission' ? null : 'mission'))}
        >
          ☑ Mission
        </button>
        <button
          type="button"
          className={mobilePanel === 'controls' ? 'is-active' : ''}
          onClick={() => setMobilePanel((panel) => (panel === 'controls' ? null : 'controls'))}
        >
          ⚙ Lab controls
        </button>
      </div>

      {/* ------------------------------- HUD ------------------------------- */}
      <div className="lg-hud">
        {/* left: mission */}
        {playMode === 'mission' ? <aside className={`lg-panel lg-mission ${mobilePanel === 'mission' ? 'is-open' : ''}`}>
          <div className="lg-panel-head">
            <div>
              <span className="lg-eyebrow">Mission</span>
              <h2>{meta.missionTitle}</h2>
            </div>
            <span className="lg-progress">
              {steps.filter((step) => step.done).length}/{steps.length}
            </span>
          </div>
          <ol className="lg-steps">
            {steps.map((step, index) => {
              const state = step.done ? 'done' : step === currentStep ? 'current' : 'todo'
              return (
                <li key={step.title} className={`lg-step is-${state}`}>
                  <span className="lg-step-marker">{step.done ? '✓' : index + 1}</span>
                  <div className="lg-step-body">
                    <strong>{step.title}</strong>
                    <span>{step.body}</span>
                    {step.control && state !== 'done' && (
                      <span className="lg-step-chip">
                        <ControlIcon id={step.control} size={13} />
                        {LAB_CONTROLS.find((control) => control.id === step.control)?.label}
                      </span>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
          {completed ? (
            <div className="lg-result">
              <span className="lg-result-badge">✓</span>
              <div className="lg-result-copy">
                <strong>{meta.resultTitle}</strong>
                <span>{meta.resultSummary}</span>
              </div>
              <div className="lg-result-actions">
                <button type="button" className="lg-result-next" onClick={() => onSwitch(nextSubject)}>
                  Next lab: {COURSE_META[nextSubject].courseShort} →
                </button>
                <button type="button" onClick={onBack}>
                  My labs
                </button>
              </div>
            </div>
          ) : (
            <div className="lg-mission-tip">
              <span className="lg-tip-dot" />
              Glowing gold ring = where the next action happens.
            </div>
          )}
        </aside> : <aside className={`lg-panel lg-mission ${mobilePanel === 'mission' ? 'is-open' : ''}`}>
          <div className="lg-panel-head">
            <div>
              <span className="lg-eyebrow">Open lab</span>
              <h2>Your experiment</h2>
            </div>
          </div>
          <p>Choose equipment, change the lab controls, and try your own setup. There is no required order or target.</p>
          <div className="lg-mission-tip"><span className="lg-tip-dot" />Use Reset bench whenever you want to start over.</div>
        </aside>}

        {/* right: experiment controls + live readout + equipment */}
        <aside className={`lg-panel lg-controls ${mobilePanel === 'controls' ? 'is-open' : ''}`}>
          <div className="lg-panel-head">
            <div>
              <span className="lg-eyebrow">Experiment</span>
              <h2>Lab controls</h2>
            </div>
          </div>

          {subject === 'chemistry' && (
            <>
              <div className="lg-control-group">
                <span className="lg-control-label">Indicator</span>
                <div className="lg-segment">
                  <button
                    type="button"
                    className={indicator === 'phenolphthalein' ? 'is-on' : ''}
                    disabled={neutralised}
                    onClick={() => setIndicator('phenolphthalein')}
                  >
                    Phenolphthalein
                  </button>
                  <button
                    type="button"
                    className={indicator === 'bromothymol' ? 'is-on' : ''}
                    disabled={neutralised}
                    onClick={() => setIndicator('bromothymol')}
                  >
                    Bromothymol
                  </button>
                </div>
                <small>{neutralised ? 'Indicator fixed after neutralisation. Reset Bench to try the other one.' : 'Pink → colourless, or blue → green at pH 7.'}</small>
              </div>
              <div className="lg-control-group">
                <span className="lg-control-label">Bunsen burner</span>
                <button
                  type="button"
                  className={`lg-toggle ${burnerOn ? 'is-on' : ''}`}
                  disabled={Boolean(busy)}
                  onClick={() => setBurnerOn((on) => !on)}
                >
                  <span className="lg-toggle-dot" />
                  {burnerOn ? 'Flame on — click to extinguish' : 'Flame off — click to light'}
                </button>
              </div>
              <ChemistryReadout neutralised={neutralised} indicator={indicator} />
            </>
          )}

          {subject === 'biology' && (
            <>
              <div className="lg-control-group">
                <span className="lg-control-label">Illuminator lamp</span>
                <button
                  type="button"
                  className={`lg-toggle ${lampOn ? 'is-on' : ''}`}
                  onClick={() => {
                    const next = !lampOn
                    setLampOn(next)
                    setFocused(false)
                  }}
                >
                  <span className="lg-toggle-dot" />
                  {lampOn ? 'Lamp on — click to switch off' : 'Lamp off — click to switch on'}
                </button>
              </div>
              <div className="lg-control-group">
                <span className="lg-control-label">Objective lens</span>
                <div className="lg-segment lg-segment-3">
                  {(['4x', '10x', '40x'] as Objective[]).map((entry) => (
                    <button
                      key={entry}
                      type="button"
                      className={objective === entry ? 'is-on' : ''}
                      onClick={() => {
                        if (entry === objective) return
                        setObjective(entry)
                        setFocused(false)
                      }}
                    >
                      {entry.replace('x', '×')}
                    </button>
                  ))}
                </div>
                <small>Low power to find the cells, 40× to see the nuclei.</small>
              </div>
              <div className="lg-control-group">
                <div className="lg-slider-head">
                  <span className="lg-control-label">Fine focus</span>
                  <span className="lg-slider-value">{focus}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={focus}
                  className="lg-slider"
                  aria-label="Focus knob"
                  onChange={(event) => {
                    setFocus(Number(event.target.value))
                    setFocused(false)
                  }}
                />
                <small>Focus is sharp near 50. Press Use on the microscope to autofocus.</small>
              </div>
              <div className="lg-control-group">
                <span className="lg-control-label">Eyepiece view</span>
                <SpecimenLens lampOn={lampOn} slidePlaced={slidePlaced} objective={objective} focus={focus} focused={focused} />
              </div>
            </>
          )}

          {subject === 'physics' && (
            <>
              <div className="lg-control-group">
                <span className="lg-control-label">Power supply</span>
                <button
                  type="button"
                  className={`lg-toggle ${powerOn ? 'is-on' : ''}`}
                  onClick={() => setPowerOn((on) => !on)}
                >
                  <span className="lg-toggle-dot" />
                  {powerOn ? 'Output ON — click to switch off' : 'Output OFF — click to switch on'}
                </button>
              </div>
              <div className="lg-control-group">
                <div className="lg-slider-head">
                  <span className="lg-control-label">Voltage V</span>
                  <span className="lg-slider-value">{voltage} V</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={1}
                  value={voltage}
                  className="lg-slider"
                  aria-label="Voltage"
                  onChange={(event) => setVoltage(Number(event.target.value))}
                />
              </div>
              <div className="lg-control-group">
                <div className="lg-slider-head">
                  <span className="lg-control-label">Resistance R</span>
                  <span className="lg-slider-value">{resistance} Ω</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={20}
                  step={1}
                  value={resistance}
                  className="lg-slider"
                  aria-label="Resistance"
                  onChange={(event) => setResistance(Number(event.target.value))}
                />
              </div>
              <PhysicsReadout
                voltage={voltage}
                resistance={resistance}
                powerOn={powerOn}
                installed={switchInstalled}
                closed={switchClosed}
              />
            </>
          )}

          <div className="lg-control-group lg-equipment">
            <span className="lg-control-label">On the bench</span>
            <div className="lg-chips">
              {Object.values(OBJECT_INFO[subject]).map((info) => (
                <button
                  key={info.id}
                  type="button"
                  className={`lg-chip ${selectedId === info.id ? 'is-selected' : ''} ${heldId === info.id ? 'is-held' : ''}`}
                  onClick={() => selectChip(info.id)}
                >
                  <span className="lg-chip-dot" />
                  {info.name}
                  {heldId === info.id && <em>held</em>}
                </button>
              ))}
            </div>
            {selectedInfo && (
              <div className="lg-selected-info">
                <strong>{selectedInfo.name}</strong>
                <span>{selectedInfo.detail}</span>
              </div>
            )}
          </div>
        </aside>

        {/* bottom: coach + dock */}
        <div className="lg-bottom">
          <div className={`lg-coach ${completed ? 'is-done' : ''} ${overTarget ? 'is-target' : ''}`}>
            <span className="lg-coach-ico">{completed ? '✓' : overTarget ? '◎' : '◆'}</span>
            <span className="lg-coach-text">{coachText}</span>
            {overTarget && <span className="lg-drop-badge">Drop zone in range — Release</span>}
          </div>
          <div className="lg-dock" role="toolbar" aria-label="Hand controls">
            <div className="lg-dock-main">
              {PRIMARY_CONTROLS.map((control) => {
                const isActive = activeControl === control.id
                const idle = !busy && ((control.id === 'move' && !heldId) || (control.id === 'release' && !heldId))
                return (
                  <button
                    key={control.id}
                    type="button"
                    className={`lg-btn ${isActive ? 'is-active' : ''} ${busy === control.id ? 'is-busy' : ''} ${control.id === 'move' && carryMode ? 'is-latched' : ''} ${idle ? 'is-idle' : ''}`}
                    disabled={Boolean(busy)}
                    onClick={() => toggleControl(control.id)}
                    title={`${control.hint} (${control.shortcut})`}
                  >
                    <span className="lg-btn-ico">
                      <ControlIcon id={control.id} />
                    </span>
                    <span className="lg-btn-label">{control.label}</span>
                    <kbd>{control.shortcut}</kbd>
                  </button>
                )
              })}
            </div>
            <div className="lg-dock-sep" aria-hidden="true" />
            <div className="lg-dock-util">
              {UTILITY_CONTROLS.map((control) => {
                const isActive = activeControl === control.id
                return (
                  <button
                    key={control.id}
                    type="button"
                    className={`lg-btn lg-btn-util ${isActive ? 'is-active' : ''} ${busy === control.id ? 'is-busy' : ''}`}
                    disabled={Boolean(busy)}
                    onClick={() => toggleControl(control.id)}
                    title={`${control.hint} (${control.shortcut})`}
                  >
                    <span className="lg-btn-ico">
                      <ControlIcon id={control.id} size={19} />
                    </span>
                    <span className="lg-btn-label">{control.label}</span>
                    <kbd>{control.shortcut}</kbd>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------- toast ----------------------------- */}
      {toast && (
        <div key={toast.key} className={`lg-toast is-${toast.tone}`} role="status" aria-live="polite">
          <span className="lg-toast-dot" />
          <span>{toast.text}</span>
        </div>
      )}

      {/* ------------------------------ overlays ---------------------------- */}
      {!ready && !error && (
        <div className="lg-loading">
          <div className="lg-loading-card">
            <div className="lg-spinner" />
            <span className="lg-eyebrow">{meta.courseLabel}</span>
            <strong>Preparing your {meta.courseShort.toLowerCase()} bench…</strong>
            <small>Setting out the glassware, lights and hands.</small>
          </div>
        </div>
      )}
      {error && (
        <div className="lg-loading">
          <div className="lg-loading-card is-error">
            <span className="lg-eyebrow">3D bench unavailable</span>
            <strong>We could not start the interactive lab.</strong>
            <small>{error}</small>
            <button type="button" className="lg-help-btn" onClick={onBack}>
              Back to subjects
            </button>
          </div>
        </div>
      )}
      {helpOpen && <HelpOverlay onClose={() => setHelpOpen(false)} />}
    </div>
  )
}
