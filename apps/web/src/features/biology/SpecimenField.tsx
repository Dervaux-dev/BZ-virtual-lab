import { useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  SPECIMENS,
  STAIN_TINTS,
  ZOOM_BY_OBJECTIVE,
  blurForFocus,
  focusStatusKey,
  projectStructure,
  type Objective,
  type SpecimenId,
  type StainId,
} from './specimens'

export interface SpecimenFieldProps {
  specimenId: SpecimenId
  objective: Objective
  focus: number
  lightOn: boolean
  stain: StainId
  showLabels: boolean
  selectedKey: string | null
  onSelect(key: string): void
}

/** Deterministic 0..1 pseudo-random value so specimen drawings never flicker. */
function seeded(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

function Chloroplast({ cx, cy, rotation = 0, scale = 1 }: { cx: number; cy: number; rotation?: number; scale?: number }) {
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rotation}) scale(${scale})`}>
      <ellipse rx={19} ry={10.5} fill="#15803d" />
      <ellipse rx={19} ry={10.5} fill="none" stroke="#14532d" strokeWidth={2.4} />
      <ellipse cx={-5} cy={-3} rx={7} ry={2.6} fill="#86efac" opacity={0.55} />
    </g>
  )
}

function Nucleus({ cx, cy, r, fill, inner }: { cx: number; cy: number; r: number; fill: string; inner: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={fill} stroke={inner} strokeWidth={Math.max(2, r * 0.14)} />
      <circle cx={cx - r * 0.22} cy={cy - r * 0.18} r={r * 0.34} fill={inner} opacity={0.75} />
      <circle cx={cx + r * 0.32} cy={cy + r * 0.28} r={r * 0.12} fill="#f8fafc" opacity={0.5} />
    </g>
  )
}

/* ------------------------------------------------------------------ onion */

function OnionDrawing() {
  const cells: Array<{ x: number; y: number; key: string }> = []
  const rows = [70, 350, 630]
  const cellW = 300
  const cellH = 240
  const gap = 26
  rows.forEach((y, row) => {
    const offset = row % 2 === 0 ? -60 : -190
    for (let column = 0; column < 5; column += 1) {
      cells.push({ x: offset + column * (cellW + gap), y, key: `${row}-${column}` })
    }
  })
  return (
    <g>
      <defs>
        <radialGradient id="onion-bg" cx="50%" cy="50%" r="72%">
          <stop offset="0%" stopColor="#fff7dc" />
          <stop offset="70%" stopColor="#fde9ae" />
          <stop offset="100%" stopColor="#f5d98a" />
        </radialGradient>
        <linearGradient id="onion-cell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fdf3cf" />
          <stop offset="100%" stopColor="#f7e2a0" />
        </linearGradient>
      </defs>
      <rect x={-500} y={-500} width={2000} height={2000} fill="url(#onion-bg)" />
      {cells.map((cell) => {
        const nucleusX = cell.x + 78
        const nucleusY = cell.y + 105
        return (
          <g key={cell.key}>
            <rect
              x={cell.x}
              y={cell.y}
              width={cellW}
              height={cellH}
              rx={18}
              fill="url(#onion-cell)"
              stroke="#a9791f"
              strokeWidth={24}
            />
            <rect
              x={cell.x + 15}
              y={cell.y + 15}
              width={cellW - 30}
              height={cellH - 30}
              rx={10}
              fill="none"
              stroke="#d9b45a"
              strokeWidth={5}
            />
            <ellipse
              cx={cell.x + cellW * 0.58}
              cy={cell.y + cellH * 0.52}
              rx={cellW * 0.31}
              ry={cellH * 0.3}
              fill="#fef9e3"
              opacity={0.6}
            />
            <Nucleus cx={nucleusX} cy={nucleusY} r={26} fill="#c2761c" inner="#8a4c0c" />
            <circle cx={cell.x + 210} cy={cell.y + 70} r={7} fill="#e0b95b" opacity={0.75} />
            <circle cx={cell.x + 250} cy={cell.y + 192} r={5} fill="#e0b95b" opacity={0.7} />
            <circle cx={cell.x + 122} cy={cell.y + 202} r={6} fill="#e0b95b" opacity={0.7} />
          </g>
        )
      })}
    </g>
  )
}

/* ------------------------------------------------------------------ plant */

function PlantDrawing() {
  const columns = [40, 370, 700]
  const rows = [60, 360, 660]
  const cellW = 310
  const cellH = 280
  const chloroplasts: Array<[number, number, number]> = [
    [42, 150, -24],
    [50, 212, 18],
    [92, 58, -32],
    [148, 236, 26],
    [222, 208, 34],
    [265, 152, -14],
    [258, 76, 22],
    [214, 46, -28],
    [122, 252, 8],
    [34, 96, 12],
  ]
  return (
    <g>
      <defs>
        <radialGradient id="plant-bg" cx="50%" cy="50%" r="75%">
          <stop offset="0%" stopColor="#f0fdf4" />
          <stop offset="70%" stopColor="#dcfce7" />
          <stop offset="100%" stopColor="#bbf7d0" />
        </radialGradient>
        <linearGradient id="plant-cytoplasm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ecfccb" />
          <stop offset="100%" stopColor="#d9f99d" />
        </linearGradient>
      </defs>
      <rect x={-500} y={-500} width={2000} height={2000} fill="url(#plant-bg)" />
      {rows.map((y, row) =>
        columns.map((x, column) => {
          const cx = x + cellW * 0.53
          const cy = y + cellH * 0.5
          return (
            <g key={`${row}-${column}`}>
              <rect x={x} y={y} width={cellW} height={cellH} rx={52} fill="#65a30d" />
              <rect x={x + 6} y={y + 6} width={cellW - 12} height={cellH - 12} rx={46} fill="none" stroke="#3f6212" strokeWidth={4} />
              <rect x={x + 24} y={y + 24} width={cellW - 48} height={cellH - 48} rx={34} fill="url(#plant-cytoplasm)" stroke="#a3e635" strokeWidth={5} />
              <ellipse cx={cx} cy={cy} rx={100} ry={72} fill="#e0f2fe" opacity={0.86} stroke="#7dd3fc" strokeWidth={4} />
              <ellipse cx={cx - 26} cy={cy - 20} rx={34} ry={18} fill="#f0f9ff" opacity={0.7} />
              <Nucleus cx={x + 62} cy={y + 72} r={25} fill="#8b5cf6" inner="#5b21b6" />
              {chloroplasts.map(([dx, dy, rotation], index) => (
                <Chloroplast key={index} cx={x + dx} cy={y + dy} rotation={rotation + row * 7 + column * 5} />
              ))}
            </g>
          )
        }),
      )}
    </g>
  )
}

/* ----------------------------------------------------------------- animal */

function AnimalDrawing() {
  const cells: Array<{ cx: number; cy: number; rx: number; ry: number; rot: number; nucleus: [number, number] }> = [
    { cx: 500, cy: 480, rx: 178, ry: 156, rot: -8, nucleus: [506, 495] },
    { cx: 160, cy: 225, rx: 150, ry: 122, rot: 16, nucleus: [178, 236] },
    { cx: 838, cy: 270, rx: 142, ry: 118, rot: -16, nucleus: [818, 282] },
    { cx: 204, cy: 782, rx: 162, ry: 132, rot: 10, nucleus: [224, 792] },
    { cx: 805, cy: 790, rx: 152, ry: 126, rot: -12, nucleus: [784, 800] },
    { cx: 520, cy: 925, rx: 120, ry: 84, rot: 5, nucleus: [540, 925] },
  ]
  return (
    <g>
      <defs>
        <radialGradient id="animal-bg" cx="50%" cy="50%" r="75%">
          <stop offset="0%" stopColor="#f0f9ff" />
          <stop offset="65%" stopColor="#dbeafe" />
          <stop offset="100%" stopColor="#bfdbfe" />
        </radialGradient>
        <radialGradient id="animal-cell" cx="42%" cy="38%" r="72%">
          <stop offset="0%" stopColor="#f8fbff" />
          <stop offset="55%" stopColor="#e0edff" />
          <stop offset="100%" stopColor="#bfdbfe" />
        </radialGradient>
      </defs>
      <rect x={-500} y={-500} width={2000} height={2000} fill="url(#animal-bg)" />
      {cells.map((cell, index) => (
        <g key={index} transform={`rotate(${cell.rot} ${cell.cx} ${cell.cy})`}>
          <ellipse cx={cell.cx + 5} cy={cell.cy + 8} rx={cell.rx + 6} ry={cell.ry + 6} fill="#60a5fa" opacity={0.22} />
          <ellipse cx={cell.cx} cy={cell.cy} rx={cell.rx} ry={cell.ry} fill="url(#animal-cell)" stroke="#2563eb" strokeWidth={10} />
          <ellipse cx={cell.cx} cy={cell.cy} rx={cell.rx - 16} ry={cell.ry - 16} fill="none" stroke="#93c5fd" strokeWidth={4} opacity={0.8} />
          <ellipse cx={cell.cx + cell.rx * 0.24} cy={cell.cy + cell.ry * 0.25} rx={cell.rx * 0.36} ry={cell.ry * 0.3} fill="#eff6ff" opacity={0.55} />
          <Nucleus cx={cell.nucleus[0]} cy={cell.nucleus[1]} r={index === 0 ? 46 : 38} fill="#1d4ed8" inner="#172554" />
          {[0, 1, 2, 3, 4].map((dot) => (
            <circle
              key={dot}
              cx={cell.cx + (seeded(index * 9 + dot) - 0.5) * cell.rx * 1.25}
              cy={cell.cy + (seeded(index * 13 + dot + 4) - 0.5) * cell.ry * 1.15}
              r={4 + seeded(index + dot * 3) * 4}
              fill="#93c5fd"
              opacity={0.65}
            />
          ))}
        </g>
      ))}
    </g>
  )
}

/* ------------------------------------------------------------------- leaf */

function LeafDrawing() {
  const palisadeColumns: ReactNode[] = []
  for (let x = -36; x < 1040; x += 78) {
    const height = 218 + seeded(x) * 22
    palisadeColumns.push(
      <g key={x}>
        <rect x={x} y={188} width={62} height={height} rx={26} fill="#86efac" stroke="#15803d" strokeWidth={7} />
        <rect x={x + 14} y={204} width={34} height={height - 32} rx={17} fill="#dcfce7" opacity={0.7} />
        {[0, 1, 2, 3, 4].map((dot) => (
          <ellipse
            key={dot}
            cx={x + 15 + (dot % 2) * 32}
            cy={216 + dot * ((height - 56) / 5) + seeded(x + dot) * 12}
            rx={8.5}
            ry={13}
            fill="#166534"
            opacity={0.9}
          />
        ))}
      </g>,
    )
  }

  const spongyCells: ReactNode[] = []
  const rows = [486, 568, 648, 724]
  rows.forEach((rowY, row) => {
    for (let column = 0; column < 10; column += 1) {
      const cx = -20 + column * 112 + (row % 2 === 0 ? 34 : 0) + (seeded(row * 20 + column) - 0.5) * 26
      const cy = rowY + (seeded(row * 31 + column + 7) - 0.5) * 30
      if (Math.hypot(cx - 752, cy - 590) < 138) continue
      // Leave an open air space for the labelled intercellular gap.
      if (Math.hypot(cx - 650, cy - 690) < 62) continue
      const rx = 50 + seeded(row * 17 + column + 2) * 14
      const ry = 36 + seeded(row * 23 + column + 5) * 10
      spongyCells.push(
        <g key={`${row}-${column}`} transform={`rotate(${(seeded(column + row * 7) - 0.5) * 44} ${cx} ${cy})`}>
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#bbf7d0" stroke="#16a34a" strokeWidth={6.5} />
          <ellipse cx={cx} cy={cy} rx={rx - 13} ry={ry - 11} fill="#dcfce7" opacity={0.55} />
          {[0, 1, 2, 3].map((dot) => {
            const angle = seeded(row * 11 + column * 5 + dot) * Math.PI * 2
            return (
              <ellipse
                key={dot}
                cx={cx + Math.cos(angle) * (rx - 20)}
                cy={cy + Math.sin(angle) * (ry - 16)}
                rx={8}
                ry={5.5}
                fill="#166534"
                opacity={0.85}
              />
            )
          })}
        </g>,
      )
    }
  })

  const epidermisCells: ReactNode[] = []
  for (let x = -90; x < 1050; x += 130) {
    epidermisCells.push(
      <rect key={`u-${x}`} x={x} y={86} width={118} height={78} rx={20} fill="#dcfce7" stroke="#4ade80" strokeWidth={7} />,
    )
  }
  for (let x = -90; x < 1050; x += 130) {
    if (x + 118 > 232 && x < 368) continue
    epidermisCells.push(
      <rect key={`l-${x}`} x={x} y={776} width={118} height={78} rx={20} fill="#dcfce7" stroke="#4ade80" strokeWidth={7} />,
    )
  }

  return (
    <g>
      <defs>
        <linearGradient id="leaf-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f7fee7" />
          <stop offset="45%" stopColor="#ecfccb" />
          <stop offset="100%" stopColor="#f0fdf4" />
        </linearGradient>
        <radialGradient id="bundle-sheath" cx="45%" cy="40%" r="70%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="100%" stopColor="#fde68a" />
        </radialGradient>
      </defs>
      <rect x={-500} y={-500} width={2000} height={2000} fill="url(#leaf-bg)" />
      {/* waxy cuticle above the upper epidermis */}
      <rect x={-400} y={66} width={1800} height={12} fill="#bef264" stroke="#65a30d" strokeWidth={3} />
      {epidermisCells}
      {palisadeColumns}
      {spongyCells}
      {/* air space highlight (intercellular gap) */}
      <ellipse cx={650} cy={690} rx={46} ry={34} fill="#f0fdf4" stroke="#86efac" strokeWidth={4} strokeDasharray="12 10" />
      {/* vascular bundle */}
      <g>
        <circle cx={752} cy={590} r={110} fill="url(#bundle-sheath)" stroke="#ca8a04" strokeWidth={8} />
        <circle cx={752} cy={590} r={84} fill="#fffbeb" stroke="#f59e0b" strokeWidth={5} />
        {[
          [722, 558, 22],
          [764, 550, 19],
          [744, 586, 21],
          [784, 584, 15],
        ].map(([cx, cy, r], index) => (
          <circle key={`x-${index}`} cx={cx} cy={cy} r={r} fill="#fca5a5" stroke="#b91c1c" strokeWidth={5} />
        ))}
        {[
          [736, 628, 14],
          [766, 622, 15],
          [796, 620, 13],
          [772, 652, 14],
          [742, 656, 11],
        ].map(([cx, cy, r], index) => (
          <circle key={`p-${index}`} cx={cx} cy={cy} r={r} fill="#93c5fd" stroke="#1d4ed8" strokeWidth={4} />
        ))}
      </g>
      {/* lower epidermis around the stoma */}
      <rect x={232} y={776} width={136} height={78} rx={16} fill="#dcfce7" stroke="#4ade80" strokeWidth={5} strokeDasharray="10 8" opacity={0.55} />
      <ellipse cx={278} cy={814} rx={27} ry={46} fill="#4ade80" stroke="#15803d" strokeWidth={6} />
      <ellipse cx={322} cy={814} rx={27} ry={46} fill="#4ade80" stroke="#15803d" strokeWidth={6} />
      <ellipse cx={278} cy={814} rx={10} ry={26} fill="#166534" opacity={0.55} />
      <ellipse cx={322} cy={814} rx={10} ry={26} fill="#166534" opacity={0.55} />
      <ellipse cx={300} cy={814} rx={11} ry={30} fill="#0f172a" />
    </g>
  )
}

const DRAWINGS: Record<SpecimenId, () => ReactNode> = {
  onion: OnionDrawing,
  plant: PlantDrawing,
  animal: AnimalDrawing,
  leaf: LeafDrawing,
}

/* ---------------------------------------------------------------- viewer */

export function SpecimenField({
  specimenId,
  objective,
  focus,
  lightOn,
  stain,
  showLabels,
  selectedKey,
  onSelect,
}: SpecimenFieldProps) {
  const { t } = useTranslation()
  const specimen = SPECIMENS[specimenId]
  const zoom = ZOOM_BY_OBJECTIVE[objective]
  const blur = blurForFocus(focus, objective)
  const tint = STAIN_TINTS[stain]
  const Drawing = DRAWINGS[specimenId]

  const projected = useMemo(
    () =>
      specimen.structures.map((structure) => ({
        structure,
        projection: projectStructure(specimen, objective, structure),
      })),
    [specimen, objective],
  )
  const visibleCount = projected.filter((entry) => entry.projection.visible).length
  const someOutside = visibleCount < projected.length
  const statusKey = focusStatusKey(focus)

  return (
    <div className="relative aspect-square w-full select-none overflow-hidden rounded-[1.75rem] border-[6px] border-slate-900 bg-slate-950 shadow-[inset_0_0_40px_rgba(0,0,0,0.65)]">
      <div
        className="absolute inset-0"
        style={{
          filter: lightOn
            ? `blur(${blur}px)`
            : `blur(${Math.max(blur, 5)}px) brightness(0.22) saturate(0.5)`,
          transform: blur > 0 && lightOn ? 'scale(1.035)' : undefined,
          transition: 'filter 140ms linear, transform 140ms linear',
        }}
      >
        <svg
          viewBox="0 0 1000 1000"
          className="h-full w-full"
          role="img"
          aria-label={t(`microscope.specimens.${specimenId}.name`)}
        >
          <g transform={`translate(500 500) scale(${zoom}) translate(${-specimen.focus.x} ${-specimen.focus.y})`}>
            <Drawing />
          </g>
        </svg>
      </div>

      {/* stain tint */}
      {lightOn && tint.opacity > 0 ? (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ backgroundColor: tint.color, opacity: tint.opacity, mixBlendMode: 'multiply' }}
        />
      ) : null}

      {/* eyepiece vignette + glass reflection */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(circle at 50% 50%, transparent 52%, rgba(2,6,23,0.62) 100%)' }}
      />
      <div className="pointer-events-none absolute left-[9%] top-[7%] h-[22%] w-[34%] -rotate-12 rounded-full bg-white/10 blur-2xl" />

      {/* corner reticle brackets */}
      <div className="pointer-events-none absolute inset-3 opacity-60">
        <span className="absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-white/70" />
        <span className="absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 border-white/70" />
        <span className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-white/70" />
        <span className="absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-white/70" />
      </div>

      {!lightOn ? (
        <div className="absolute inset-0 z-20 grid place-items-center bg-slate-950/55 p-6 text-center">
          <div className="max-w-xs">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-amber-300">
              {t('microscope.fieldOfView')}
            </p>
            <p className="mt-2 text-sm font-semibold leading-snug text-slate-100">
              {t('microscope.fieldLightOff')}
            </p>
          </div>
        </div>
      ) : null}

      {/* labels */}
      {lightOn && showLabels ? (
        <>
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            aria-hidden
          >
            {projected.map(({ structure, projection }) => {
              if (!projection.visible) return null
              const selected = selectedKey === structure.key
              return (
                <g key={structure.key}>
                  <line
                    x1={projection.point.x}
                    y1={projection.point.y}
                    x2={projection.anchor.x}
                    y2={projection.anchor.y}
                    stroke={selected ? '#fbbf24' : '#f8fafc'}
                    strokeWidth={selected ? 0.42 : 0.26}
                    strokeLinecap="round"
                    opacity={selected ? 1 : 0.88}
                  />
                  <circle
                    cx={projection.point.x}
                    cy={projection.point.y}
                    r={selected ? 1.15 : 0.8}
                    fill={selected ? '#fbbf24' : '#f8fafc'}
                    stroke="#0f172a"
                    strokeWidth={0.28}
                  />
                </g>
              )
            })}
          </svg>
          {projected.map(({ structure, projection }) => {
            if (!projection.visible) return null
            const selected = selectedKey === structure.key
            return (
              <button
                key={structure.key}
                type="button"
                onClick={() => onSelect(structure.key)}
                aria-pressed={selected}
                className={[
                  'absolute z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-lg backdrop-blur transition sm:text-xs',
                  selected
                    ? 'border-amber-300 bg-amber-400 text-slate-950 ring-2 ring-amber-200/60'
                    : 'border-white/40 bg-slate-950/80 text-white hover:border-amber-300 hover:bg-slate-900',
                ].join(' ')}
                style={{ left: `${projection.anchor.x}%`, top: `${projection.anchor.y}%` }}
              >
                {t(`microscope.structureNames.${structure.key}`)}
              </button>
            )
          })}
        </>
      ) : null}

      {/* HUD chips */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full border border-white/15 bg-slate-950/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-200 backdrop-blur">
          {t('microscope.magnification')} · {objective}
        </span>
        <span
          className={[
            'rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] backdrop-blur',
            statusKey === 'sharp'
              ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200'
              : statusKey === 'soft'
                ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                : 'border-rose-400/40 bg-rose-400/15 text-rose-200',
          ].join(' ')}
        >
          {t(`microscope.focusStatus.${statusKey}`)}
        </span>
      </div>

      {lightOn && showLabels && someOutside ? (
        <div className="pointer-events-none absolute left-3 top-3 z-10 max-w-[70%] rounded-lg border border-white/15 bg-slate-950/70 px-2.5 py-1.5 text-[10px] font-semibold leading-snug text-slate-200 backdrop-blur">
          {t('microscope.outsideField')}
        </div>
      ) : null}
    </div>
  )
}
