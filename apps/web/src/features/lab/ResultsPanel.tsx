import {
  BarController,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartData,
} from 'chart.js'
import { useTranslation } from 'react-i18next'
import { Chart } from 'react-chartjs-2'
import type { RunChart } from '../../simulation'
import { useExperiment } from '../../store/experiment'

ChartJS.register(
  BarController,
  BarElement,
  CategoryScale,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
)

const COLORS = ['#2f6b45', '#17a2dc', '#c99a00', '#a12d2d']
const CHEMISTRY_COLORS = ['#2563eb', '#f43f5e', '#8b5cf6', '#14b8a6']

function toChartData(chart: RunChart, colors: string[]): ChartData {
  return {
    labels: chart.labels,
    datasets: chart.series.map((series, index) => ({
      label: series.label,
      data: series.data,
      backgroundColor: `${colors[index % colors.length]}99`,
      borderColor: colors[index % colors.length],
      borderWidth: 2,
    })),
  }
}

const LEVEL_COLORS: Record<string, string> = {
  info: 'text-[#2f6b45]',
  warn: 'text-[#a06a00]',
  error: 'text-[#a12d2d]',
}

export function ResultsPanel() {
  const { t } = useTranslation()
  const results = useExperiment((state) => state.results)
  const runState = useExperiment((state) => state.runState)
  const chemistry = useExperiment((state) => state.subject === 'chemistry')

  return (
    <section className="flex h-full flex-col bg-white">
      <header className={`flex items-center justify-between border-b px-3 py-2 ${chemistry ? 'border-[#d5e3fb] bg-[#dce9ff]' : 'border-[#d6e2da] bg-[#e6efe9]'}`}>
        <h2 className={`text-xs font-bold uppercase tracking-widest ${chemistry ? 'text-[#1d4ed8]' : 'text-[#2f6b45]'}`}>
          {t('panels.results')}
        </h2>
        {results && (
          <span
            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
              results.status === 'completed'
                ? chemistry ? 'bg-[#dbeafe] text-[#1d4ed8]' : 'bg-[#dff0e6] text-[#2f6b45]'
                : 'bg-[#fdecec] text-[#a12d2d]'
            }`}
          >
            {t(results.status === 'completed' ? 'results.completed' : 'results.failed')}
          </span>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-auto p-3">
        {!results ? (
          runState === 'running' || runState === 'paused' ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <div className={`h-8 w-8 rounded-full border-4 border-[#dbeafe] border-t-[#2563eb] ${runState === 'running' ? 'animate-spin' : ''}`} />
              <p className="text-sm font-semibold text-[#172554]">{t(runState === 'running' ? 'workspace.running' : 'workspace.paused')}</p>
              <p className="text-xs text-[#536b91]">{t('workspace.runHint')}</p>
            </div>
          ) : (
            <p className="text-xs text-[#4b6b5a]">{t('results.empty')}</p>
          )
        ) : (
          <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr_1fr]">
            <div>
              <h3 className={`text-[11px] font-bold uppercase tracking-wide ${chemistry ? 'text-[#1d4ed8]' : 'text-[#2f6b45]'}`}>
                {t('results.readings')}
              </h3>
              {results.readings.length === 0 ? (
                <p className="mt-1 text-xs text-[#7a9487]">-</p>
              ) : (
                <table className="mt-1 w-full text-left text-xs">
                  <tbody>
                    {results.readings.map((reading, index) => (
                      <tr key={`${reading.label}-${index}`} className={`border-b ${chemistry ? 'border-[#e8effb]' : 'border-[#eef2ef]'}`}>
                        <td className={`py-1 pr-2 ${chemistry ? 'text-[#536b91]' : 'text-[#4b6b5a]'}`}>{reading.label}</td>
                        <td className={`py-1 text-right font-semibold ${chemistry ? 'text-[#172554]' : 'text-[#0b3d2c]'}`}>
                          {reading.value}
                          {reading.unit ? ` ${reading.unit}` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div>
              <h3 className={`text-[11px] font-bold uppercase tracking-wide ${chemistry ? 'text-[#1d4ed8]' : 'text-[#2f6b45]'}`}>
                {t('results.log')}
              </h3>
              <ul className="mt-1 max-h-36 space-y-1 overflow-auto text-xs">
                {results.log.map((entry, index) => (
                  <li key={`${entry.at}-${index}`} className={LEVEL_COLORS[entry.level] ?? 'text-[#4b6b5a]'}>
                    {entry.message}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className={`text-[11px] font-bold uppercase tracking-wide ${chemistry ? 'text-[#1d4ed8]' : 'text-[#2f6b45]'}`}>
                {t('results.charts')}
              </h3>
              {results.charts.length === 0 ? (
                <p className="mt-1 text-xs text-[#7a9487]">-</p>
              ) : (
                <div className="mt-1 space-y-2">
                  {results.charts.map((chart) => (
                    <div key={chart.title} className="rounded border border-[#eef2ef] p-2">
                      <p className="text-[11px] font-semibold text-[#4b6b5a]">{chart.title}</p>
                      <div className="h-28">
                        <Chart
                          type={chart.type}
                          data={toChartData(chart, chemistry ? CHEMISTRY_COLORS : COLORS)}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: { legend: { display: chart.series.length > 1 } },
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
