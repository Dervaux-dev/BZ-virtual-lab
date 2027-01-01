import type { DistillationState } from '@bz/core'
import { receiverAPercent, receiverTotalMl, remainingTotalMl } from '@bz/core'

interface DistillationBenchProps {
  state: DistillationState
  assembled: Set<string>
  onHeat(value: number): void
  onStart(): void
  onPause(): void
  onReset(): void
  onChangeFlask(): void
}

const GLASS = '#cbd5e1'
const GLASS_DARK = '#94a3b8'

export function DistillationBench({
  state,
  assembled,
  onHeat,
  onStart,
  onPause,
  onReset,
  onChangeFlask,
}: DistillationBenchProps) {
  const has = (part: string): boolean => assembled.has(part)

  const remaining = remainingTotalMl(state)
  const receiver = receiverTotalMl(state)
  const flaskFill = Math.min(1, remaining / 100)
  const receiverFill = Math.min(1, receiver / 60)
  const temp = state.vapourTempC
  const tempRatio = Math.min(1, Math.max(0, (temp - 20) / 85))
  const boiling = state.running && state.heat >= 5 && temp > 55
  const glow = Math.min(1, state.heat / 10)

  return (
    <div className="rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 to-slate-100 p-3">
      <style>{`
        @keyframes bz-vapour { to { stroke-dashoffset: -160; } }
        .bz-vapour { animation: bz-vapour 2.4s linear infinite; }
        @keyframes bz-drip {
          0% { transform: translateY(0); opacity: 0; }
          15% { opacity: 1; }
          85% { opacity: 1; }
          100% { transform: translateY(44px); opacity: 0; }
        }
        .bz-drip { animation: bz-drip 1.7s linear infinite; }
        @keyframes bz-bubble {
          0% { transform: translateY(0); opacity: 0.9; }
          100% { transform: translateY(-30px); opacity: 0; }
        }
        .bz-bubble { animation: bz-bubble 2.2s ease-in infinite; }
        @keyframes bz-water { to { stroke-dashoffset: -80; } }
        .bz-water { animation: bz-water 1.4s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .bz-vapour, .bz-drip, .bz-bubble, .bz-water { animation: none; }
        }
      `}</style>

      <svg
        viewBox="0 0 760 470"
        className="h-auto w-full touch-manipulation select-none"
        role="img"
        aria-label="Fractional distillation apparatus"
      >
        <defs>
          <clipPath id="bz-flask-clip">
            <circle cx="190" cy="282" r="47" />
          </clipPath>
          <clipPath id="bz-receiver-clip">
            <path d="M505 268 L535 268 L560 352 Q561 364 548 364 L492 364 Q479 364 480 352 Z" />
          </clipPath>
          <linearGradient id="bz-liquid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
          <linearGradient id="bz-distillate" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="100%" stopColor="#fcd34d" />
          </linearGradient>
        </defs>

        {/* bench */}
        <rect x="0" y="402" width="760" height="14" rx="6" fill="#d6c3a5" />
        <rect x="0" y="416" width="760" height="8" rx="4" fill="#c3ae8d" />

        {/* heating mantle */}
        <g opacity={has('mantle') ? 1 : 0.12}>
          <rect x="128" y="330" width="124" height="42" rx="8" fill="#334155" />
          <rect x="128" y="330" width="124" height="8" rx="4" fill="#475569" />
          <circle cx="240" cy="351" r="7" fill="#f59e0b" opacity={0.3 + glow * 0.7} />
          <rect x="140" y="348" width="70" height="4" rx="2" fill="#64748b" />
        </g>
        <ellipse cx="190" cy="336" rx="58" ry="9" fill="#f97316" opacity={0.05 + glow * 0.45} />

        {/* round-bottom flask */}
        <g opacity={has('flask') ? 1 : 0.12}>
          <circle cx="190" cy="282" r="48" fill="#e2e8f0" fillOpacity="0.5" stroke={GLASS} strokeWidth="2.5" />
          <g clipPath="url(#bz-flask-clip)">
            <rect
              x="140"
              y={282 + 48 - 96 * flaskFill}
              width="100"
              height={96 * flaskFill}
              fill="url(#bz-liquid)"
              opacity="0.9"
            />
          </g>
          {boiling ? (
            <>
              <circle className="bz-bubble" cx="178" cy="300" r="3.5" fill="#fff7ed" opacity="0.85" />
              <circle className="bz-bubble" cx="196" cy="305" r="2.5" fill="#fff7ed" opacity="0.85" style={{ animationDelay: '0.7s' }} />
              <circle className="bz-bubble" cx="188" cy="296" r="3" fill="#fff7ed" opacity="0.85" style={{ animationDelay: '1.3s' }} />
            </>
          ) : null}
          <rect x="182" y="230" width="16" height="28" fill="#e2e8f0" fillOpacity="0.5" stroke={GLASS} strokeWidth="2" />
        </g>

        {/* boiling chips */}
        {has('chips') ? (
          <g fill="#78350f" opacity="0.8">
            <circle cx="176" cy="316" r="3" />
            <circle cx="196" cy="320" r="2.6" />
            <circle cx="187" cy="323" r="2.2" />
          </g>
        ) : null}

        {/* fractionating column with packing */}
        <g opacity={has('column') ? 1 : 0.12}>
          <rect x="178" y="128" width="24" height="104" rx="3" fill="#e2e8f0" fillOpacity="0.45" stroke={GLASS} strokeWidth="2.2" />
          {Array.from({ length: 7 }).map((_, index) => (
            <circle key={index} cx="190" cy={140 + index * 13} r="4.6" fill="#94a3b8" opacity="0.55" />
          ))}
        </g>

        {/* distillation head */}
        <g opacity={has('head') ? 1 : 0.12}>
          <path
            d="M190 128 L190 110 Q190 98 202 98 L312 98 Q324 98 324 110 L324 128"
            fill="none"
            stroke={GLASS}
            strokeWidth="12"
            strokeLinejoin="round"
          />
          <path
            d="M190 128 L190 110 Q190 98 202 98 L312 98 Q324 98 324 110 L324 128"
            fill="none"
            stroke="#f1f5f9"
            strokeWidth="7"
            strokeLinejoin="round"
          />
        </g>

        {/* thermometer */}
        <g opacity={has('thermometer') ? 1 : 0.12}>
          <rect x="246" y="60" width="8" height="50" rx="4" fill="#f8fafc" stroke={GLASS_DARK} strokeWidth="1.5" />
          <circle cx="250" cy="114" r="6" fill="#ef4444" />
          <rect
            x="248"
            y={106 - 44 * tempRatio}
            width="4"
            height={44 * tempRatio}
            rx="2"
            fill="#ef4444"
          />
          <text x="264" y="70" fontSize="13" fontWeight="700" fill="#0f172a">
            {Math.round(temp)} °C
          </text>
        </g>

        {/* condenser */}
        <g opacity={has('condenser') ? 1 : 0.12} transform="translate(324 128) rotate(15)">
          <rect x="0" y="-6" width="186" height="46" rx="9" fill="#dbeafe" fillOpacity="0.65" stroke={GLASS} strokeWidth="2.2" />
          <rect x="6" y="10" width="174" height="12" rx="6" fill="#f8fafc" stroke={GLASS_DARK} strokeWidth="1.4" />
          <rect x="171" y="-14" width="12" height="12" rx="3" fill="#bfdbfe" stroke={GLASS_DARK} strokeWidth="1.4" />
          <rect x="14" y="38" width="12" height="12" rx="3" fill="#bfdbfe" stroke={GLASS_DARK} strokeWidth="1.4" />
        </g>

        {/* cooling water */}
        {has('waterIn') ? (
          <path
            className={state.running ? 'bz-water' : undefined}
            d="M150 444 C150 410 250 405 300 300 C316 268 322 214 336 186"
            fill="none"
            stroke="#2563eb"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray="10 7"
          />
        ) : null}
        {has('waterOut') ? (
          <path
            className={state.running ? 'bz-water' : undefined}
            d="M470 166 C500 150 520 120 540 84 L596 84"
            fill="none"
            stroke="#0d9488"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray="10 7"
          />
        ) : null}

        {/* receiving adapter */}
        <g opacity={has('adapter') ? 1 : 0.12}>
          <path d="M498 196 Q516 206 518 234 L518 252" fill="none" stroke={GLASS} strokeWidth="9" strokeLinecap="round" />
          <path d="M498 196 Q516 206 518 234 L518 252" fill="none" stroke="#f1f5f9" strokeWidth="5" strokeLinecap="round" />
        </g>

        {/* receiving flask */}
        <g opacity={has('receiver') ? 1 : 0.12}>
          <path
            d="M505 268 L535 268 L560 352 Q561 364 548 364 L492 364 Q479 364 480 352 Z"
            fill="#e2e8f0"
            fillOpacity="0.45"
            stroke={GLASS}
            strokeWidth="2.4"
          />
          <g clipPath="url(#bz-receiver-clip)">
            <rect
              x="476"
              y={356 - 88 * receiverFill}
              width="90"
              height={88 * receiverFill}
              fill="url(#bz-distillate)"
              opacity="0.95"
            />
          </g>
          <rect x="513" y="252" width="14" height="18" fill="#e2e8f0" fillOpacity="0.5" stroke={GLASS} strokeWidth="2" />
        </g>

        {/* vapour path */}
        {has('column') && has('head') && has('condenser') && state.running && temp > 55 ? (
          <path
            className="bz-vapour"
            d="M190 320 L190 120 L318 104 C360 116 420 150 470 180 L516 240"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="4"
            strokeDasharray="5 11"
            strokeLinecap="round"
            opacity="0.95"
          />
        ) : null}

        {/* distillate drops */}
        {has('receiver') && state.running && temp > 55 && receiver < 60 ? (
          <circle className="bz-drip" cx="518" cy="254" r="3.4" fill="#fcd34d" />
        ) : null}

        {/* labels */}
        <text x="128" y="392" fontSize="11" fontWeight="600" fill="#475569">
          Heating mantle
        </text>
        <text x="430" y="240" fontSize="11" fontWeight="600" fill="#475569">
          Liebig condenser
        </text>
        <text x="500" y="392" fontSize="11" fontWeight="600" fill="#475569">
          Receiving flask
        </text>
      </svg>

      <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
        <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
          <span className="whitespace-nowrap">Heat</span>
          <input
            type="range"
            min={0}
            max={10}
            step={1}
            value={state.heat}
            onChange={(event) => onHeat(Number(event.target.value))}
            className="h-2 w-full accent-orange-500"
            aria-label="Heating level"
          />
          <span className="w-12 text-right tabular-nums">{state.heat}/10</span>
        </label>

        <div className="flex flex-wrap gap-2">
          {state.running ? (
            <button
              type="button"
              onClick={onPause}
              className="min-h-11 rounded-lg bg-slate-800 px-4 text-sm font-semibold text-white hover:bg-slate-700"
            >
              Pause
            </button>
          ) : (
            <button
              type="button"
              onClick={onStart}
              disabled={remaining <= 0.25}
              className="min-h-11 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Start heating
            </button>
          )}
          <button
            type="button"
            onClick={onChangeFlask}
            disabled={receiver < 0.5}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Change flask
          </button>
          <button
            type="button"
            onClick={onReset}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-600">
        <span>
          Distillate: <strong className="tabular-nums">{receiver.toFixed(1)} mL</strong>
        </span>
        <span>
          In the flask: <strong className="tabular-nums">{remaining.toFixed(1)} mL</strong>
        </span>
        <span>
          Distillate is <strong className="tabular-nums">{receiverAPercent(state).toFixed(0)}% A</strong>
        </span>
      </div>
    </div>
  )
}
