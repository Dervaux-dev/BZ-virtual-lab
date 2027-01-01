import { LAB_CONTROLS, type LabControlId, type Objective } from './courseData'

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */

const ICON_PATHS: Record<LabControlId, React.ReactNode> = {
  reach: (
    <>
      <path d="M3 12h7" />
      <path d="M7 8l4 4-4 4" />
      <circle cx="17" cy="12" r="4.2" />
      <circle cx="17" cy="12" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  grab: (
    <>
      <path d="M7.5 12V5.6a1.4 1.4 0 0 1 2.8 0V10" />
      <path d="M10.3 10V4.4a1.4 1.4 0 0 1 2.8 0V10" />
      <path d="M13.1 10V5.8a1.4 1.4 0 0 1 2.8 0V11" />
      <path d="M15.9 11.5V9.6a1.4 1.4 0 0 1 2.8 0v4.6a6.2 6.2 0 0 1-6.2 6.2h-1.1a5.8 5.8 0 0 1-4.6-2.3l-2.2-3a1.55 1.55 0 0 1 2.3-2.1l1.6 1.5" />
    </>
  ),
  move: (
    <>
      <path d="M12 3v18M3 12h18" />
      <path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />
    </>
  ),
  rotate: (
    <>
      <path d="M20 12a8 8 0 1 1-2.7-6" />
      <path d="M20 3.8V8h-4.2" />
      <path d="M12 8.5v4l2.6 1.5" />
    </>
  ),
  use: (
    <>
      <path d="M13 2.5 4.5 13.6h6.3L9.6 21.5l8.9-11.6h-6.2l0.7-7.4z" />
    </>
  ),
  release: (
    <>
      <path d="M12 3v10" />
      <path d="M8 9.2l4 4 4-4" />
      <path d="M4 17.5h16" />
      <path d="M6.5 20.5h11" />
    </>
  ),
  resetHands: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.8-6.3" />
      <path d="M3.5 4.5v4.6h4.6" />
      <path d="M9.5 12.2h5M12 9.7v5" />
    </>
  ),
  resetBench: (
    <>
      <path d="M4 7.5h16" />
      <path d="M6.2 7.5v11.8h11.6V7.5" />
      <path d="M9.2 7.5V4.4h5.6v3.1" />
      <path d="M9.8 11.2v4.8M14.2 11.2v4.8" />
    </>
  ),
}

export function ControlIcon({ id, size = 22 }: { id: LabControlId; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICON_PATHS[id]}
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Biology live specimen lens                                          */
/* ------------------------------------------------------------------ */

interface Cell {
  x: number
  y: number
  w: number
  h: number
  nx: number
  ny: number
  rot: number
}

function buildCells(): Cell[] {
  const cells: Cell[] = []
  const cols = 9
  const rows = 9
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const seed = row * 31 + col * 17 + 3
      const jitter = (n: number): number => {
        const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453
        return v - Math.floor(v)
      }
      const w = 56 + jitter(1) * 12
      const h = 34 + jitter(2) * 9
      const x = -48 + col * 58 + (row % 2 === 0 ? 0 : 29) + (jitter(3) - 0.5) * 7
      const y = -40 + row * 38 + (jitter(4) - 0.5) * 7
      cells.push({
        x,
        y,
        w,
        h,
        nx: x + w * (0.35 + jitter(5) * 0.3),
        ny: y + h * (0.4 + jitter(6) * 0.25),
        rot: (jitter(7) - 0.5) * 8,
      })
    }
  }
  return cells
}

const ONION_CELLS = buildCells()

export interface SpecimenLensProps {
  lampOn: boolean
  slidePlaced: boolean
  objective: Objective
  focus: number
  focused: boolean
}

export function SpecimenLens({ lampOn, slidePlaced, objective, focus, focused }: SpecimenLensProps) {
  const zoom = objective === '40x' ? 1.72 : objective === '10x' ? 0.98 : 0.62
  const defocus = focused ? 0 : Math.min(9, Math.abs(focus - 50) / 4.2)
  const lit = lampOn && slidePlaced
  const bright = lit ? 1 : 0.12
  const caption = !slidePlaced
    ? 'No slide on the stage'
    : !lampOn
      ? 'Lamp is off'
      : focused
        ? `${objective.replace('x', '×')} · in focus`
        : Math.abs(focus - 50) <= 3
          ? `${objective.replace('x', '×')} · sharp — press Use to focus`
          : `${objective.replace('x', '×')} · out of focus`
  return (
    <div className="lg-lens">
      <div className="lg-lens-scope" aria-label="Microscope eyepiece view">
        <div className="lg-lens-eye" style={{ opacity: bright }}>
          <svg viewBox="0 0 240 240" className="lg-lens-svg" style={{ transform: `scale(${zoom})`, filter: `blur(${defocus}px)` }}>
            <rect x="-160" y="-160" width="560" height="560" fill="#f4e6ff" />
            {ONION_CELLS.map((cell, index) => (
              <g key={index} transform={`rotate(${cell.rot} ${cell.x + cell.w / 2} ${cell.y + cell.h / 2})`}>
                <rect
                  x={cell.x}
                  y={cell.y}
                  width={cell.w}
                  height={cell.h}
                  rx={11}
                  fill={index % 3 === 0 ? '#efdcff' : '#f4e6ff'}
                  stroke="#9b6be0"
                  strokeWidth={2.6}
                />
                <ellipse cx={cell.nx} cy={cell.ny} rx={7.4} ry={5.6} fill="#7c3aed" opacity={0.9} />
                <circle cx={cell.nx + 1.4} cy={cell.ny - 1} r={1.9} fill="#3b0764" />
              </g>
            ))}
          </svg>
        </div>
        <div className="lg-lens-vignette" />
        <div className="lg-lens-reticle" aria-hidden="true" />
        {!lit && (
          <div className="lg-lens-empty">
            <span>{!slidePlaced ? 'Slide not mounted' : 'Lamp is off'}</span>
            <small>{!slidePlaced ? 'Release the slide over the stage' : 'Turn the lamp on in Lab controls'}</small>
          </div>
        )}
        <span className="lg-lens-zoom">{objective.replace('x', '×')}</span>
      </div>
      <div className="lg-lens-caption">{caption}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Chemistry live status                                               */
/* ------------------------------------------------------------------ */

export interface ChemistryReadoutProps {
  neutralised: boolean
  indicator: 'phenolphthalein' | 'bromothymol'
}

export function ChemistryReadout({ neutralised, indicator }: ChemistryReadoutProps) {
  const color = neutralised
    ? indicator === 'phenolphthalein'
      ? 'rgba(215, 238, 245, 0.45)'
      : '#1fb56b'
    : indicator === 'phenolphthalein'
      ? '#e6458f'
      : '#2563eb'
  const name = neutralised
    ? indicator === 'phenolphthalein'
      ? 'neutral · colourless'
      : 'neutral · green'
    : indicator === 'phenolphthalein'
      ? 'basic · pink'
      : 'basic · blue'
  return (
    <div className="lg-readout">
      <div className="lg-readout-top">
        <div className="lg-ph">
          <span className="lg-readout-label">Solution pH</span>
          <strong className="lg-ph-value">{neutralised ? '7' : '13'}</strong>
          <span className={`lg-readout-pill ${neutralised ? 'is-good' : ''}`}>{neutralised ? 'Neutral' : 'Basic'}</span>
        </div>
        <div className="lg-swatch-wrap">
          <div className="lg-swatch-checker">
            <div className="lg-swatch-dot" style={{ background: color }} />
          </div>
          <span className="lg-swatch-name">{name}</span>
        </div>
      </div>
      <div className="lg-equation">{neutralised ? 'HCl + NaOH → NaCl + H₂O' : 'HCl + NaOH — reaction not complete'}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Physics live ammeter readout                                        */
/* ------------------------------------------------------------------ */

export interface PhysicsReadoutProps {
  voltage: number
  resistance: number
  powerOn: boolean
  installed: boolean
  closed: boolean
}

export function PhysicsReadout({ voltage, resistance, powerOn, installed, closed }: PhysicsReadoutProps) {
  const complete = installed && closed && powerOn
  const current = complete ? voltage / resistance : 0
  return (
    <div className="lg-readout">
      <div className="lg-ammeter">
        <div>
          <span className="lg-readout-label">Ammeter reading</span>
          <strong className="lg-amp-value">{current.toFixed(2)} A</strong>
        </div>
        <span className={`lg-readout-pill ${complete ? 'is-good' : ''}`}>{complete ? 'Lamp lit' : 'No current'}</span>
      </div>
      <div className="lg-formula">
        <span>I = V ÷ R</span>
        <strong>
          {voltage} V ÷ {resistance} Ω = {current.toFixed(2)} A
        </strong>
      </div>
      <div className="lg-lamp-row">
        <span className={`lg-lamp-dot ${complete ? 'is-on' : ''}`} />
        {complete ? 'Filament lamp glowing' : !installed ? 'Switch not installed yet' : !closed ? 'Switch is open' : 'Power supply is off'}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Help overlay                                                        */
/* ------------------------------------------------------------------ */

export function HelpOverlay({ onClose }: { onClose: () => void }) {
  const main = LAB_CONTROLS.filter((control) => control.tone === 'primary')
  const utility = LAB_CONTROLS.filter((control) => control.tone === 'utility')
  return (
    <div className="lg-modal-backdrop" role="dialog" aria-modal="true" aria-label="How to play" onClick={onClose}>
      <div className="lg-modal" onClick={(event) => event.stopPropagation()}>
        <div className="lg-modal-head">
          <div>
            <span className="lg-eyebrow">Student guide</span>
            <h2>How to play</h2>
          </div>
          <button type="button" className="lg-icon-btn" onClick={onClose} aria-label="Close help">
            ✕
          </button>
        </div>
        <p className="lg-modal-lead">
          Use the robot-style hand controls to interact with the equipment, just like real lab hands. Follow the mission
          checklist on the left and use the experiment controls on the right.
        </p>
        <div className="lg-help-grid">
          {[...main, ...utility].map((control) => (
            <div key={control.id} className="lg-help-item">
              <span className="lg-help-icon">
                <ControlIcon id={control.id} size={18} />
              </span>
              <div>
                <strong>
                  {control.label} <kbd>{control.shortcut}</kbd>
                </strong>
                <span>{control.hint}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="lg-help-tips">
          <span>🖱️ Click equipment to select it</span>
          <span>🔄 Drag the bench to look around</span>
          <span>🔍 Scroll to zoom in and out</span>
          <span>🎯 Glowing ring = drop zone</span>
        </div>
      </div>
    </div>
  )
}
