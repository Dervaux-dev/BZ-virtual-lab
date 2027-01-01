import { Link } from 'react-router-dom'
import { useRenderMode, type QualityMode, type RenderPreference } from '../../store/renderMode'

interface ModeOption {
  value: RenderPreference
  label: string
  description: string
  badge?: string
}

const MODE_OPTIONS: ModeOption[] = [
  {
    value: 'auto',
    label: 'Auto',
    description: 'Recommended for this device',
  },
  {
    value: 'full3d',
    label: 'Full 3D',
    description: 'Detailed lab & lighting',
  },
  {
    value: 'lite3d',
    label: 'Lite 3D',
    description: 'Fast low-poly 3D',
    badge: 'Low-end',
  },
  {
    value: '2d',
    label: '2D Interactive',
    description: 'Works without WebGL 2',
  },
]

const MODE_LABEL: Record<QualityMode, string> = {
  full3d: 'Full 3D',
  lite3d: 'Lite 3D',
  '2d': '2D Interactive',
}

export function GraphicsModeSelector({ compact = false }: { compact?: boolean }) {
  const preference = useRenderMode((state) => state.preference)
  const mode = useRenderMode((state) => state.mode)
  const capabilities = useRenderMode((state) => state.capabilities)
  const setPreference = useRenderMode((state) => state.setPreference)
  const refreshDetection = useRenderMode((state) => state.refreshDetection)

  const visibleOptions = MODE_OPTIONS.filter(
    (option) =>
      option.value === 'auto' || capabilities.supportedModes.includes(option.value),
  )

  return (
    <section
      aria-label="Graphics mode"
      className={
        compact
          ? 'rounded-xl border border-[#e0e3fb] bg-white p-4'
          : 'rounded-2xl border border-[#e0e3fb] bg-white p-5 shadow-[0_10px_30px_rgba(39,49,119,0.06)]'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6268d9]">
            Graphics Mode
          </p>
          <p className="mt-1 text-xs text-[#6470a3]">
            Active: <strong className="text-[#172554]">{MODE_LABEL[mode]}</strong> ·{' '}
            {capabilities.reason}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/prototype"
            className="inline-flex min-h-[40px] items-center rounded-lg bg-[#6268d9] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#5359c4]"
          >
            Test 3 Modes →
          </Link>
          <button
            type="button"
            onClick={refreshDetection}
            className="min-h-[40px] rounded-lg border border-[#cbd2f7] px-3 py-1.5 text-xs font-semibold text-[#6268d9] transition hover:bg-[#f4f5ff]"
          >
            Re-check device
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {visibleOptions.map((option) => {
          const selected = preference === option.value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => setPreference(option.value)}
              className={`min-h-[48px] rounded-xl border px-3.5 py-2.5 text-left transition ${
                selected
                  ? 'border-[#6268d9] bg-[#eef0ff] text-[#172554]'
                  : 'border-[#e0e3fb] bg-[#fafbff] text-[#334155] hover:border-[#b9c1f5]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{option.label}</span>
                {option.badge && (
                  <span className="rounded-full bg-[#e0f2fe] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0369a1]">
                    {option.badge}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#6470a3]">{option.description}</p>
            </button>
          )
        })}
      </div>
    </section>
  )
}
