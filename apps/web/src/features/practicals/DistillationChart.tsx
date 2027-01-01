import type { DistillationHistoryPoint } from '@bz/core'

interface DistillationChartProps {
  history: DistillationHistoryPoint[]
  timeLabel: string
  tempLabel: string
  title: string
}

const WIDTH = 640
const HEIGHT = 220
const PAD_LEFT = 42
const PAD_RIGHT = 12
const PAD_TOP = 16
const PAD_BOTTOM = 30

export function DistillationChart({ history, timeLabel, tempLabel, title }: DistillationChartProps) {
  const maxTime = Math.max(60, history.length > 0 ? history[history.length - 1].timeS : 60)
  const minTemp = 20
  const maxTemp = 110

  const x = (timeS: number): number =>
    PAD_LEFT + (timeS / maxTime) * (WIDTH - PAD_LEFT - PAD_RIGHT)
  const y = (tempC: number): number =>
    HEIGHT - PAD_BOTTOM - ((tempC - minTemp) / (maxTemp - minTemp)) * (HEIGHT - PAD_TOP - PAD_BOTTOM)

  const points = history.map((point) => `${x(point.timeS).toFixed(1)},${y(point.tempC).toFixed(1)}`).join(' ')
  const last = history[history.length - 1]

  return (
    <figure className="rounded-xl border border-slate-200 bg-white p-3">
      <figcaption className="mb-1 text-sm font-semibold text-slate-800">{title}</figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" role="img" aria-label={title}>
        {[20, 40, 60, 80, 100].map((value) => (
          <g key={value}>
            <line
              x1={PAD_LEFT}
              x2={WIDTH - PAD_RIGHT}
              y1={y(value)}
              y2={y(value)}
              stroke="#e2e8f0"
              strokeWidth="1"
            />
            <text x={PAD_LEFT - 6} y={y(value) + 4} textAnchor="end" fontSize="10" fill="#64748b">
              {value}
            </text>
          </g>
        ))}

        <line x1={PAD_LEFT} x2={WIDTH - PAD_RIGHT} y1={y(60)} y2={y(60)} stroke="#f59e0b" strokeDasharray="5 5" strokeWidth="1.4" />
        <line x1={PAD_LEFT} x2={WIDTH - PAD_RIGHT} y1={y(100)} y2={y(100)} stroke="#0ea5e9" strokeDasharray="5 5" strokeWidth="1.4" />

        <polyline points={points} fill="none" stroke="#dc2626" strokeWidth="2.5" strokeLinejoin="round" />

        {last ? <circle cx={x(last.timeS)} cy={y(last.tempC)} r="4" fill="#dc2626" /> : null}

        <line x1={PAD_LEFT} x2={PAD_LEFT} y1={PAD_TOP} y2={HEIGHT - PAD_BOTTOM} stroke="#94a3b8" />
        <line
          x1={PAD_LEFT}
          x2={WIDTH - PAD_RIGHT}
          y1={HEIGHT - PAD_BOTTOM}
          y2={HEIGHT - PAD_BOTTOM}
          stroke="#94a3b8"
        />

        <text x={WIDTH / 2} y={HEIGHT - 6} textAnchor="middle" fontSize="11" fill="#475569">
          {timeLabel}
        </text>
        <text x={12} y={HEIGHT / 2} textAnchor="middle" fontSize="11" fill="#475569" transform={`rotate(-90 12 ${HEIGHT / 2})`}>
          {tempLabel}
        </text>
      </svg>
    </figure>
  )
}
