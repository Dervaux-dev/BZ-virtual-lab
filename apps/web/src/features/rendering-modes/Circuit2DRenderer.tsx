import { resistorBandColors } from '@bz/core'
import type { AdaptiveCircuitRendererProps } from './types'

export function Circuit2DRenderer({
  model,
  solution,
  onAction,
}: AdaptiveCircuitRendererProps) {
  const isParallel = model.preset === 'parallel'
  const flowing = solution.status === 'running' && solution.supplyCurrentA > 0.001
  const bands = resistorBandColors(model.resistance)
  const brightness = solution.bulbBrightness
  const durationSec = flowing
    ? Math.max(0.55, Math.min(3.5, 1.4 / Math.max(0.2, solution.supplyCurrentA)))
    : 0

  const wireColor =
    solution.status === 'short'
      ? '#f87171'
      : flowing
        ? '#38bdf8'
        : '#475569'

  return (
    <div className="flex h-full min-h-[340px] w-full flex-col items-center justify-center rounded-2xl border border-slate-800 bg-[#0b172a] p-4">
      <div className="mb-2 flex w-full max-w-xl items-center justify-between text-xs text-slate-400">
        <span className="font-semibold uppercase tracking-wider text-emerald-300">
          2D Interactive Schematic (Zero WebGL)
        </span>
        <span>Click the switch or battery to toggle</span>
      </div>

      <svg
        viewBox="0 0 640 320"
        className="w-full max-w-2xl select-none"
        role="img"
        aria-label={`${isParallel ? 'Parallel' : 'Series'} circuit diagram`}
      >
        <defs>
          <radialGradient id="bulbGlow2d" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity={0.95 * brightness} />
            <stop offset="45%" stopColor="#facc15" stopOpacity={0.45 * brightness} />
            <stop offset="100%" stopColor="#facc15" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Grid backdrop */}
        <rect x="8" y="8" width="624" height="304" rx="16" fill="#0f213d" stroke="#1e3a5f" />

        {/* Main wiring */}
        {isParallel ? (
          <g stroke={wireColor} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 90 160 L 90 72 L 210 72" />
            <path d="M 285 72 L 320 72 L 320 132 L 540 132 L 540 248 L 90 248 L 90 160" />
            <path d="M 320 72 L 540 72 L 540 132" />
            <path id="loopPath" d="M 90 160 L 90 72 L 540 72 L 540 248 L 90 248 Z" stroke="none" />
          </g>
        ) : (
          <g stroke={wireColor} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 90 160 L 90 72 L 210 72" />
            <path d="M 285 72 L 385 72" />
            <path d="M 465 72 L 540 72 L 540 248 L 90 248 L 90 160" />
            <path id="loopPath" d="M 90 160 L 90 72 L 540 72 L 540 248 L 90 248 Z" stroke="none" />
          </g>
        )}

        {/* Animated current dots */}
        {flowing &&
          [0, 0.25, 0.5, 0.75].map((offset) => (
            <circle key={offset} r="5" fill="#7dd3fc">
              <animateMotion
                dur={`${durationSec}s`}
                begin={`-${offset * durationSec}s`}
                repeatCount="indefinite"
              >
                <mpath href="#loopPath" />
              </animateMotion>
            </circle>
          ))}

        {/* Battery (clickable) */}
        <g
          className="cursor-pointer"
          onClick={() => onAction({ type: 'TOGGLE_SUPPLY' })}
          role="button"
          tabIndex={0}
          aria-label="Toggle battery power"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onAction({ type: 'TOGGLE_SUPPLY' })
            }
          }}
        >
          <rect x="64" y="128" width="52" height="64" rx="8" fill="#1e293b" stroke={model.supplyOn ? '#38bdf8' : '#64748b'} strokeWidth="2.5" />
          <line x1="76" y1="150" x2="104" y2="150" stroke="#f8fafc" strokeWidth="4" />
          <line x1="82" y1="168" x2="98" y2="168" stroke="#94a3b8" strokeWidth="4" />
          <text x="90" y="212" textAnchor="middle" fill="#e2e8f0" fontSize="13" fontWeight="700">
            {model.supplyOn ? `${model.voltage.toFixed(1)} V` : 'OFF'}
          </text>
          <text x="90" y="227" textAnchor="middle" fill="#94a3b8" fontSize="10">
            Battery
          </text>
        </g>

        {/* Switch (clickable) */}
        <g
          className="cursor-pointer"
          onClick={() => onAction({ type: 'TOGGLE_SWITCH' })}
          role="button"
          tabIndex={0}
          aria-label="Toggle circuit switch"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onAction({ type: 'TOGGLE_SWITCH' })
            }
          }}
        >
          <rect x="198" y="44" width="98" height="46" rx="10" fill="#132642" stroke="#334155" strokeWidth="1.5" />
          <circle cx="212" cy="72" r="5" fill="#e2e8f0" />
          <circle cx="282" cy="72" r="5" fill="#e2e8f0" />
          <line
            x1="212"
            y1="72"
            x2={model.switchClosed ? 282 : 272}
            y2={model.switchClosed ? 72 : 50}
            stroke={model.switchClosed ? '#34d399' : '#fbbf24'}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <text x="247" y="34" textAnchor="middle" fill="#cbd5e1" fontSize="11" fontWeight="700">
            Switch ({model.switchClosed ? 'CLOSED' : 'OPEN'})
          </text>
        </g>

        {/* Resistor R1 */}
        <g transform={isParallel ? 'translate(0, 60)' : 'translate(0, 0)'}>
          <rect x="385" y="56" width="80" height="32" rx="8" fill="#d6c5a3" stroke="#78350f" strokeWidth="2" />
          {bands.map((color, idx) => (
            <rect key={idx} x={398 + idx * 14} y="57" width="8" height="30" fill={color} />
          ))}
          <text x="425" y={isParallel ? '104' : '46'} textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">
            R1 = {model.resistance} Ω
          </text>
        </g>

        {/* Bulb L1 */}
        <g transform={isParallel ? 'translate(-115, 0)' : 'translate(0, 176)'}>
          {brightness > 0 && <circle cx="540" cy="72" r="46" fill="url(#bulbGlow2d)" />}
          <circle
            cx="540"
            cy="72"
            r="22"
            fill={brightness > 0 ? `rgba(254, 240, 138, ${0.25 + 0.7 * brightness})` : '#1e293b'}
            stroke={solution.bulbOverloaded ? '#f87171' : '#e2e8f0'}
            strokeWidth="2.5"
          />
          <path d="M 530 62 L 550 82 M 550 62 L 530 82" stroke={brightness > 0 ? '#854d0e' : '#64748b'} strokeWidth="2.5" />
          <text x="540" y={isParallel ? '40' : '114'} textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">
            Bulb L1 ({model.bulbResistance} Ω)
          </text>
        </g>

        {/* Ammeter badge */}
        <g transform="translate(220, 224)">
          <rect x="0" y="0" width="128" height="48" rx="10" fill="#0f172a" stroke="#22d3ee" strokeWidth="2" />
          <text x="64" y="20" textAnchor="middle" fill="#67e8f9" fontSize="10" fontWeight="700">
            AMMETER (I)
          </text>
          <text x="64" y="38" textAnchor="middle" fill="#f8fafc" fontSize="15" fontWeight="800">
            {solution.supplyCurrentA.toFixed(3)} A
          </text>
        </g>

        {/* Voltmeter badge */}
        <g transform="translate(366, 224)">
          <rect x="0" y="0" width="128" height="48" rx="10" fill="#0f172a" stroke="#a78bfa" strokeWidth="2" />
          <text x="64" y="20" textAnchor="middle" fill="#c4b5fd" fontSize="10" fontWeight="700">
            VOLTMETER (V)
          </text>
          <text x="64" y="38" textAnchor="middle" fill="#f8fafc" fontSize="15" fontWeight="800">
            {Math.abs(solution.voltmeter.voltageV).toFixed(2)} V
          </text>
        </g>
      </svg>
    </div>
  )
}
